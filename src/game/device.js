// Device detection: touch controls and the mobile performance profile
const mq = (q) => { try { return matchMedia(q).matches; } catch (e) { return false; } };
const ua = navigator.userAgent || '';
const mobileUA = /Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);

// a touch screen with no fine pointer (phones, tablets); touch laptops keep mouse + keyboard
export const IS_TOUCH = (mq('(pointer: coarse)') && !mq('(any-pointer: fine)')) || (mobileUA && navigator.maxTouchPoints > 0);
export const IS_MOBILE = IS_TOUCH || mobileUA;
export const IS_PHONE = IS_MOBILE && Math.min(screen.width, screen.height) <= 540;
