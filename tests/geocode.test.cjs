const assert = require('node:assert/strict');
const { test } = require('node:test');
const { NodeApiError } = require('n8n-workflow');
const { createHarness } = require('./harness.cjs');
const success = require('./fixtures/geocode.success.json');

const address = 'تهران، میدان آزادی';

function harness(addresses, options) {
	return createHarness(addresses.map((address) => ({ operation: 'geocode', address })), {
		request: async () => success,
		...options,
	});
}

test('sends the address in the JSON query parameter and returns all matches in order', async () => {
	const { calls, run } = harness([` ${address} `]);
	assert.deepEqual(await run(), [[{ json: success, pairedItem: { item: 0 } }]]);
	assert.deepEqual(calls, [
		{
			credential: 'neshanApi',
			method: 'GET',
			url: 'https://api.neshan.org/geocoding/v1',
			qs: { json: JSON.stringify({ address }) },
			headers: { 'Content-Type': 'application/json' },
			json: true,
			disableFollowRedirect: true,
		},
	]);
});

test('rejects blank and non-string addresses without calling Neshan', async () => {
	for (const value of [undefined, null, '', ' \t ', 123, true, [], {}]) {
		const { calls, run } = harness([value]);
		await assert.rejects(run, { name: 'NodeOperationError', message: 'Address must be a nonblank string' });
		assert.equal(calls.length, 0);
	}
});

test('preserves an empty results array and rejects invalid response shapes', async () => {
	const empty = { items: [] };
	assert.deepEqual(await harness([address], { request: async () => empty }).run(), [
		[{ json: empty, pairedItem: { item: 0 } }],
	]);

	for (const response of [null, {}, { items: {} }, { items: [{}] }, {
		items: [{ location: { latitude: 91, longitude: 0 } }],
	}, { items: [{ location: { latitude: 0, longitude: '51' } }] }]) {
		const { run } = harness([address], { request: async () => response });
		await assert.rejects(run, { name: 'NodeOperationError', message: 'Unexpected Neshan geocode response' });
	}
});

test('handles HTTP errors without exposing private request data and pairs later items', async () => {
	const request = async ({ qs }) => {
		if (JSON.parse(qs.json).address === 'Synthetic private request input') {
			throw new Error('Synthetic private HTTP details');
		}
		return success;
	};
	await assert.rejects(harness(['Synthetic private request input'], { request }).run, (error) => {
		assert.ok(error instanceof NodeApiError);
		assert.equal(error.message, 'Neshan geocode request failed');
		assert.doesNotMatch(JSON.stringify(error), /Synthetic private/);
		return true;
	});

	const { run, calls } = harness(['Synthetic private request input', '', address], {
		request,
		continueOnFail: true,
	});
	assert.deepEqual(await run(), [[
		{ json: { error: 'Neshan geocode request failed' }, pairedItem: { item: 0 } },
		{ json: { error: 'Address must be a nonblank string' }, pairedItem: { item: 1 } },
		{ json: success, pairedItem: { item: 2 } },
	]]);
	assert.equal(calls.length, 2);
});
