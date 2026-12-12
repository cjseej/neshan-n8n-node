const assert = require('node:assert/strict');
const { Neshan } = require('../dist/nodes/Neshan/Neshan.node.js');

function createHarness(inputs, { continueOnFail = false, request }) {
	const node = new Neshan();
	const calls = [];
	const context = {
		getInputData: () => inputs.map((json) => ({ json })),
		getNodeParameter: (name, itemIndex, fallback) =>
			Object.hasOwn(inputs[itemIndex], name) ? inputs[itemIndex][name] : fallback,
		continueOnFail: () => continueOnFail,
		getNode: () => ({
			id: 'neshan-test',
			name: 'Neshan',
			type: 'n8n-nodes-neshan.neshan',
			typeVersion: 1,
			position: [0, 0],
			parameters: { address: 'Synthetic private node input' },
		}),
		helpers: {
			async httpRequestWithAuthentication(credential, options) {
				assert.equal(this, context);
				calls.push({ credential, ...options });
				return request(options);
			},
		},
	};
	return { calls, run: () => node.execute.call(context) };
}

module.exports = { createHarness };
