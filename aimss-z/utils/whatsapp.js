const WHATSAPP_NUMBER = '94772254522';

export function sendWhatsAppMessage(message) {
    const encoded = encodeURIComponent(message);
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encoded}`, '_blank');
}

export function buildDonorMessage(data) {
    return `*New Monthly Donor Enrollment* 🌟

Name: ${data.fullName}
Organization: ${data.organization || 'N/A'}
Phone: ${data.phone}
Expected Monthly Contribution: LKR ${data.contribution}
Additional Message: ${data.message || 'None'}

_Sent from AIMSS@Z Website_`;
}

export function buildStudentMessage(data) {
    return `*New Student Enrollment* 🎓

Student Name: ${data.studentName}
Age: ${data.age}
Gender: ${data.gender}
Parent Phone: ${data.parentPhone}

O/L Results:
  • Maths: ${data.mathsResult}
  • Science: ${data.scienceResult}
  • English: ${data.englishResult}

Father's Occupation: ${data.fatherOccupation}
Preferred Stream: ${data.stream}
Previous School: ${data.previousSchool}
Address: ${data.address || 'N/A'}

_Sent from AIMSS@Z Website_`;
}

export function buildContactMessage(data) {
    return `*Website Contact Message* 📩

Name: ${data.name}
Phone: ${data.phone}
Message: ${data.message}

_Sent from AIMSS@Z Website_`;
}
