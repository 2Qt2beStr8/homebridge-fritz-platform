'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { extractDeviceXml } = require('../src/utils/rawdevice');

const XML = `<devicelist version="1">
<device identifier="11111 0000001" id="17" functionbitmask="896"><name>Other</name></device>
<device identifier="15282 0427918" id="19" functionbitmask="3146016"><name>Button</name><button id="5000"><lastpressedtimestamp>1</lastpressedtimestamp></button></device>
</devicelist>`;

test('extractDeviceXml finds the device block by AIN (spaces ignored)', () => {
  const block = extractDeviceXml(XML, '152820427918');
  assert.ok(block.includes('<name>Button</name>'));
  assert.ok(!block.includes('Other'));
});

test('extractDeviceXml returns false for unknown AIN or bad input', () => {
  assert.strictEqual(extractDeviceXml(XML, '999'), false);
  assert.strictEqual(extractDeviceXml(null, '1'), false);
  assert.strictEqual(extractDeviceXml(XML, ''), false);
});
