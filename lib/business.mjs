export const phone = '+1 (252) 375-8304';
const digits = phone.replace(/\D/g, '');
export const call = 'tel:+' + digits;
export const whatsapp = 'https://wa.me/' + digits;
export const street = '3700 Pegasus Dr, Suite 500';
export const city = 'Bakersfield, CA 93308';
export const map = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(street + ', ' + city);
