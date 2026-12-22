"use client";
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiGet } from '@/utils/api';

const DEFAULT_SITE_CONFIG = {
  brandName: 'AIMSS@Z',
  logo1Url: '/images/zahira.jpg',
  logo2Url: '/images/aims.jpg',
  navLinks: [
    { name: 'Home', href: '/' },
    { name: 'About Us', href: '/about' },
    { name: 'Activities', href: '/activities' },
    { name: 'Future Plans', href: '/future-plans' },
    { name: 'Gallery', href: '/gallery' },
    { name: 'Contact', href: '/contact' },
  ],
  welcomeTitle: 'Welcome to AIMSS@Z',
  welcomeLead: 'The Association for Improvement of Mathematics and Science Streams at Zahira National School Hambantota.',
  welcomeBody: 'Formed by a dedicated group of alumni, we strive to transform our school into a center of excellence for Advanced Level Physical and Biological Science streams.',
  missionText: 'Transforming our school into a center for learning Advanced Level Physical Sciences and Biological sciences streams for Tamil medium students in Hambantota district.',
  visionText: 'Development of the knowledge, skills and attitudes of the Tamil medium students who are studying in the A/L section and providing guidance to plan their future and creating a better society through educating them.',
  footerDescription: 'Transforming Zahira National School into a center for excellence in Science education.',
  footerAddress: 'Zahira National School, Hambantota, Sri Lanka',
  footerEmail: 'zahirascienceunio@gmail.com',
  footerPhone: '+94 772254522',
  facebookUrl: 'https://www.facebook.com/share/187iZDm2rB/',
  copyrightText: 'AIMSS@Z. All rights reserved.',
};

const CmsContext = createContext({
  cms: {},
  siteConfig: DEFAULT_SITE_CONFIG,
  refreshCms: async () => {},
});

export function CmsProvider({ children }) {
  const [cms, setCms] = useState({});
  const [siteConfig, setSiteConfig] = useState(DEFAULT_SITE_CONFIG);

  const refreshCms = useCallback(async () => {
    try {
      const data = await apiGet('/api/public/cms', { skipAuth: true });
      if (data?.cms) setCms(data.cms);
      if (data?.siteConfig) setSiteConfig({ ...DEFAULT_SITE_CONFIG, ...data.siteConfig });
    } catch {
      // keep defaults if backend is unreachable
    }
  }, []);

  useEffect(() => {
    refreshCms();
  }, [refreshCms]);

  return (
    <CmsContext.Provider value={{ cms, siteConfig, refreshCms }}>
      {children}
    </CmsContext.Provider>
  );
}

export function useCms() {
  return useContext(CmsContext);
}
