'use strict';

const KINDS = ['template', 'routine'];

const Config = (templateConfig) => {
  const name = templateConfig.name;
  const identifier = ['string', 'number'].includes(typeof templateConfig.identifier)
    ? String(templateConfig.identifier).trim()
    : '';
  const kind = templateConfig.kind || 'template';

  return {
    active: templateConfig.active || false,
    name,
    type: 'template',
    subtype: KINDS.includes(kind) ? kind : false,
    identifier: identifier || name, // the name in the FRITZ!Box is enough
  };
};

module.exports = Config;
