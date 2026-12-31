#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Oracle Cloud (OCI) Always-Free VPS Auto-Provisioning Retry Script
# ==============================================================================
# Retries creating an Always-Free compute instance across all Availability
# Domains in your region until Oracle Cloud capacity becomes available.
#
# Supports:
#   - VM.Standard.A1.Flex   (Always Free ARM: up to 4 OCPUs, 24 GB RAM)
#   - VM.Standard.E2.1.Micro (Always Free AMD: 1 OCPU, 1 GB RAM)
#
# Auth options:
#   1) Existing ~/.oci/config
#   2) Environment variables:
#        OCI_USER_OCID, OCI_TENANCY_OCID, OCI_FINGERPRINT, OCI_REGION,
#        and OCI_PRIVATE_KEY (PEM content) or OCI_PRIVATE_KEY_FILE (path)
# ==============================================================================

SHAPE="${OCI_SHAPE:-VM.Standard.A1.Flex}"          # or VM.Standard.E2.1.Micro
OCPUS="${OCI_OCPUS:-2}"                            # A1.Flex: 1..4 (Always Free total: 4)
MEMORY_GB="${OCI_MEMORY_GB:-12}"                   # A1.Flex: 1..24 (Always Free total: 24)
BOOT_VOLUME_GB="${OCI_BOOT_VOLUME_GB:-50}"         # Always Free total: 200 GB
INSTANCE_NAME="${OCI_INSTANCE_NAME:-aimss-z-vps}"
RETRY_INTERVAL="${OCI_RETRY_INTERVAL:-60}"         # seconds between full AD sweeps
SSH_KEY_PATH="${OCI_SSH_KEY_PATH:-$HOME/.ssh/oci_aimss_z}"
LOG_FILE="${OCI_LOG_FILE:-/tmp/oci-provision.log}"

log() {
  local ts
  ts="$(date -u '+%Y-%m-%d %H:%M:%S UTC')"
  echo "[$ts] $*" | tee -a "$LOG_FILE"
}

die() {
  log "ERROR: $*"
  exit 1
}

# 1. Ensure OCI CLI is installed
if ! command -v oci >/dev/null 2>&1; then
  log "OCI CLI not found. Installing oci-cli via pip..."
  python3 -m pip install --user --quiet oci-cli
  export PATH="$HOME/.local/bin:$PATH"
  command -v oci >/dev/null 2>&1 || die "Failed to install oci-cli."
fi

command -v jq >/dev/null 2>&1 || die "jq is required. Install jq and re-run."

# 2. Configure ~/.oci/config from env vars if not already present
mkdir -p "$HOME/.oci"
chmod 700 "$HOME/.oci"

if [[ ! -f "$HOME/.oci/config" ]]; then
  [[ -n "${OCI_USER_OCID:-}" ]] || die "Missing OCI_USER_OCID (and no ~/.oci/config found)."
  [[ -n "${OCI_TENANCY_OCID:-}" ]] || die "Missing OCI_TENANCY_OCID."
  [[ -n "${OCI_FINGERPRINT:-}" ]] || die "Missing OCI_FINGERPRINT."
  [[ -n "${OCI_REGION:-}" ]] || die "Missing OCI_REGION (e.g. ap-mumbai-1, ap-singapore-1, us-ashburn-1)."

  KEY_FILE="${OCI_PRIVATE_KEY_FILE:-$HOME/.oci/oci_api_key.pem}"
  RAW_KEY="${OCI_PEM_CONTENT:-${OCI_PRIVATE_KEY_NEW:-${OCI_API_KEY_PEM:-${OCI_PRIVATE_KEY:-}}}}"
  if [[ -n "$RAW_KEY" ]]; then
    python3 - <<'PYEOF' "$KEY_FILE" "$RAW_KEY"
import os, re, sys
key = sys.argv[2].strip()
# Normalize literal \n or space-flattened PEM into valid multi-line PEM
key = key.replace("\\n", "\n")
m = re.match(r"^(-----BEGIN [A-Z0-9 ]+-----)\s*(.*?)\s*(-----END [A-Z0-9 ]+-----)(?:\s*OCI_API_KEY)?\s*$", key, re.S)
if m:
    header, body, footer = m.groups()
    body_clean = re.sub(r"\s+", "", body)
    wrapped = "\n".join(body_clean[i:i+64] for i in range(0, len(body_clean), 64))
    content = f"{header}\n{wrapped}\n{footer}\n"
else:
    content = key + ("\n" if not key.endswith("\n") else "")
with open(sys.argv[1], "w") as f:
    f.write(content)
os.chmod(sys.argv[1], 0o600)
PYEOF
  elif [[ ! -f "$KEY_FILE" ]]; then
    die "Missing OCI_PRIVATE_KEY or OCI_PRIVATE_KEY_FILE."
  fi

  cat > "$HOME/.oci/config" <<EOF
[DEFAULT]
user=${OCI_USER_OCID}
fingerprint=${OCI_FINGERPRINT}
tenancy=${OCI_TENANCY_OCID}
region=${OCI_REGION}
key_file=${KEY_FILE}
EOF
  chmod 600 "$HOME/.oci/config"
  log "Created ~/.oci/config for region ${OCI_REGION}."
fi

export OCI_CLI_SUPPRESS_FILE_PERMISSIONS_WARNING=True

COMPARTMENT_ID="${OCI_COMPARTMENT_OCID:-${OCI_TENANCY_OCID:-}}"
if [[ -z "$COMPARTMENT_ID" ]]; then
  COMPARTMENT_ID="$(awk -F= '/^tenancy=/{print $2; exit}' "$HOME/.oci/config" | tr -d '[:space:]')"
fi
[[ -n "$COMPARTMENT_ID" ]] || die "Could not determine Compartment/Tenancy OCID."

# Verify authentication works
log "Verifying OCI credentials..."
oci iam region-subscription list --tenancy-id "$COMPARTMENT_ID" >/dev/null \
  || die "OCI authentication failed. Check OCIDs, fingerprint, region, and API private key."
log "OCI authentication verified."

# 3. Ensure SSH keypair exists
if [[ ! -f "${SSH_KEY_PATH}.pub" ]]; then
  mkdir -p "$(dirname "$SSH_KEY_PATH")"
  ssh-keygen -t ed25519 -N "" -f "$SSH_KEY_PATH" -C "aimss-z-oci" >/dev/null
  log "Generated SSH keypair at ${SSH_KEY_PATH}"
fi
SSH_PUB_KEY="$(cat "${SSH_KEY_PATH}.pub")"

# 4. Discover Availability Domains
mapfile -t ADS < <(oci iam availability-domain list --compartment-id "$COMPARTMENT_ID" | jq -r '.data[].name')
[[ ${#ADS[@]} -gt 0 ]] || die "No Availability Domains found."
log "Found ${#ADS[@]} Availability Domain(s): ${ADS[*]}"

# 5. Discover or create VCN + Public Subnet (with ports 22, 80, 443 open)
SUBNET_ID="${OCI_SUBNET_OCID:-}"
if [[ -z "$SUBNET_ID" ]]; then
  SUBNET_ID="$(oci network subnet list --compartment-id "$COMPARTMENT_ID" \
    | jq -r '.data[] | select(."prohibit-public-ip-on-vnic" == false) | .id' | head -n1)"
fi

if [[ -z "$SUBNET_ID" ]]; then
  log "No public subnet found. Creating VCN, Internet Gateway, Security List (22/80/443), and Public Subnet..."
  VCN_ID="$(oci network vcn create \
    --compartment-id "$COMPARTMENT_ID" \
    --cidr-block "10.0.0.0/16" \
    --display-name "aimss-z-vcn" \
    --dns-label "aimsszvcn" \
    --wait-for-state AVAILABLE | jq -r '.data.id')"

  IGW_ID="$(oci network internet-gateway create \
    --compartment-id "$COMPARTMENT_ID" \
    --vcn-id "$VCN_ID" \
    --is-enabled true \
    --display-name "aimss-z-igw" \
    --wait-for-state AVAILABLE | jq -r '.data.id')"

  RT_ID="$(oci network route-table list --compartment-id "$COMPARTMENT_ID" --vcn-id "$VCN_ID" | jq -r '.data[0].id')"
  oci network route-table update --rt-id "$RT_ID" --force \
    --route-rules "[{\"destination\":\"0.0.0.0/0\",\"destinationType\":\"CIDR_BLOCK\",\"networkEntityId\":\"$IGW_ID\"}]" >/dev/null

  SL_ID="$(oci network security-list list --compartment-id "$COMPARTMENT_ID" --vcn-id "$VCN_ID" | jq -r '.data[0].id')"
  oci network security-list update --security-list-id "$SL_ID" --force \
    --ingress-security-rules '[
      {"protocol":"6","source":"0.0.0.0/0","tcpOptions":{"destinationPortRange":{"min":22,"max":22}}},
      {"protocol":"6","source":"0.0.0.0/0","tcpOptions":{"destinationPortRange":{"min":80,"max":80}}},
      {"protocol":"6","source":"0.0.0.0/0","tcpOptions":{"destinationPortRange":{"min":443,"max":443}}}
    ]' \
    --egress-security-rules '[{"protocol":"all","destination":"0.0.0.0/0"}]' >/dev/null

  SUBNET_ID="$(oci network subnet create \
    --compartment-id "$COMPARTMENT_ID" \
    --vcn-id "$VCN_ID" \
    --cidr-block "10.0.1.0/24" \
    --display-name "aimss-z-public-subnet" \
    --dns-label "aimsszpub" \
    --route-table-id "$RT_ID" \
    --security-list-ids "[\"$SL_ID\"]" \
    --prohibit-public-ip-on-vnic false \
    --wait-for-state AVAILABLE | jq -r '.data.id')"
  log "Created Public Subnet: $SUBNET_ID"
else
  log "Using existing Public Subnet: $SUBNET_ID"
fi

# 6. Discover latest Ubuntu 24.04 image compatible with each target shape
if [[ -n "${OCI_SHAPES:-}" ]]; then
  read -r -a TARGET_SHAPES <<< "$OCI_SHAPES"
elif [[ "$SHAPE" == "ALL" ]]; then
  TARGET_SHAPES=("VM.Standard.A1.Flex" "VM.Standard.E2.1.Micro")
else
  TARGET_SHAPES=("$SHAPE")
fi

declare -A SHAPE_IMAGES
for S in "${TARGET_SHAPES[@]}"; do
  IMG="${OCI_IMAGE_OCID:-}"
  if [[ -z "$IMG" ]]; then
    IMG="$(oci compute image list \
      --compartment-id "$COMPARTMENT_ID" \
      --operating-system "Canonical Ubuntu" \
      --operating-system-version "24.04" \
      --shape "$S" \
      --sort-by TIMECREATED \
      --sort-order DESC \
      | jq -r '.data[0].id // empty')"
  fi
  [[ -n "$IMG" ]] || die "Could not find a Canonical Ubuntu 24.04 image for shape $S."
  SHAPE_IMAGES["$S"]="$IMG"
  log "Using Ubuntu 24.04 Image for $S: $IMG"
done

# 7. Launch loop across all shapes & Availability Domains until capacity is available
ATTEMPT=0
log "Starting provisioning loop for $INSTANCE_NAME (shapes: ${TARGET_SHAPES[*]})..."
while true; do
  for S in "${TARGET_SHAPES[@]}"; do
    SHAPE_ARGS=()
    if [[ "$S" == "VM.Standard.A1.Flex" ]]; then
      SHAPE_ARGS=(--shape-config "{\"ocpus\":${OCPUS},\"memoryInGBs\":${MEMORY_GB}}")
    fi

    for AD in "${ADS[@]}"; do
      ATTEMPT=$((ATTEMPT + 1))
      log "Attempt #$ATTEMPT [$S] in AD: $AD"

      set +e
      OUTPUT="$(oci compute instance launch \
        --compartment-id "$COMPARTMENT_ID" \
        --availability-domain "$AD" \
        --shape "$S" \
        "${SHAPE_ARGS[@]}" \
        --display-name "$INSTANCE_NAME" \
        --image-id "${SHAPE_IMAGES[$S]}" \
        --subnet-id "$SUBNET_ID" \
        --assign-public-ip true \
        --boot-volume-size-in-gbs "$BOOT_VOLUME_GB" \
        --metadata "{\"ssh_authorized_keys\":\"${SSH_PUB_KEY}\"}" \
        --wait-for-state RUNNING 2>&1)"
      STATUS=$?
      set -e

      if [[ $STATUS -eq 0 ]]; then
        INSTANCE_ID="$(echo "$OUTPUT" | jq -r '.data.id')"
        PUBLIC_IP="$(oci compute instance list-vnics --instance-id "$INSTANCE_ID" | jq -r '.data[0]."public-ip"')"
        log "SUCCESS! Instance provisioned and RUNNING ($S)."
        log "Instance ID : $INSTANCE_ID"
        log "Public IP   : $PUBLIC_IP"
        log "SSH Command : ssh -i $SSH_KEY_PATH ubuntu@$PUBLIC_IP"
        exit 0
      fi

      if echo "$OUTPUT" | grep -qiE "Out of host capacity|OutOfCapacity|InternalError|LimitExceeded|TooManyRequests"; then
        log "No capacity / limit / rate-limited for $S in $AD. Will continue..."
        if echo "$OUTPUT" | grep -qiE "TooManyRequests|429"; then
          sleep 15
        fi
      else
        log "Unexpected error from OCI ($S):"
        echo "$OUTPUT" | tee -a "$LOG_FILE"
        exit 1
      fi
    done
  done

  log "Sleeping ${RETRY_INTERVAL}s before next sweep..."
  sleep "$RETRY_INTERVAL"
done
