'use strict';

// Returns the raw <device> XML block of the given AIN from a FRITZ!Box "getdevicelistinfos" answer
// (used for debugging devices the library cannot read). Returns false if not found.
exports.extractDeviceXml = (xml, ain) => {
  if (typeof xml !== 'string' || !ain) return false;
  const wanted = String(ain).replace(/\s/g, '');
  const blocks = xml.match(/<device\b[\s\S]*?<\/device>/g) || [];
  return (
    blocks.find((block) => {
      const match = block.match(/<device\b[^>]*\bidentifier="([^"]*)"/);
      return match && match[1].replace(/\s/g, '') === wanted;
    }) || false
  );
};
