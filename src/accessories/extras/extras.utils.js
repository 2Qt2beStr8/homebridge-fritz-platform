'use strict';

// "+49", "0049" or "49" -> "49"
exports.normalizeCountryPrefix = (prefix) =>
  String(prefix || '')
    .replace(/\D/g, '')
    .replace(/^00/, '');

// "0941" or "941" -> "941"
exports.normalizeCityPrefix = (prefix) =>
  String(prefix || '')
    .replace(/\D/g, '')
    .replace(/^0/, '');

// All spellings under which the FRITZ!Box may report a number of the phonebook
exports.phoneNumberVariants = (number, countryPrefix, cityPrefix) => {
  const digits = String(number || '')
    .replace(/\+/g, '00')
    .replace(/\D/g, '');

  if (!digits) {
    return [];
  }

  const variants = [digits];

  if (countryPrefix && digits.startsWith('00' + countryPrefix)) {
    const national = digits.slice(2 + countryPrefix.length);

    variants.push('0' + national, '+' + countryPrefix + national);

    if (cityPrefix && national.startsWith(cityPrefix)) {
      variants.push(national.slice(cityPrefix.length));
    }
  } else if (digits.startsWith('00')) {
    variants.push('+' + digits.slice(2));
  } else if (cityPrefix && digits.startsWith('0' + cityPrefix)) {
    variants.push(digits.slice(1 + cityPrefix.length));
  }

  return [...new Set(variants.filter((variant) => variant))];
};

const toArray = (value) => (value === undefined || value === null ? [] : Array.isArray(value) ? value : [value]);

// Contacts of one FRITZ!Box phonebook (xml2js result) -> [{ name, number: [...] }]
exports.parseContacts = (book, countryPrefix, cityPrefix) =>
  toArray(book && book.phonebooks && book.phonebooks.phonebook && book.phonebooks.phonebook.contact)
    .map((contact) => ({
      name: contact.person && contact.person.realName ? contact.person.realName : 'Unknown',
      number: toArray(contact.telephony && contact.telephony.number).flatMap((entry) =>
        exports.phoneNumberVariants(typeof entry === 'object' ? entry._ : entry, countryPrefix, cityPrefix)
      ),
    }))
    .filter((contact) => contact.number.length);
