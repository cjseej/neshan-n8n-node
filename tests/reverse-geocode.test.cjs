const assert = require('node:assert/strict');
const { test } = require('node:test');
const { NodeApiError, NodeOperationError } = require('n8n-workflow');
const { NeshanApi } = require('../dist/credentials/NeshanApi.credentials.js');
const { createHarness } = require('./harness.cjs');
const success = require('./fixtures/reverse-geocode.success.json');

function harness(inputs, options) {
	return createHarness(inputs, { request: async () => success, ...options });
}

test('defaults old workflows to reverse geocode and returns the full authenticated response', async () => {
	const { calls, run } = harness([{ latitude: '35.6997', longitude: 51.3371 }]);
	assert.deepEqual(await run(), [[{ json: success, pairedItem: { item: 0 } }]]);
	assert.deepEqual(calls, [
		{
			credential: 'neshanApi',
			method: 'GET',
			url: 'https://api.neshan.org/v5/reverse',
			qs: { lat: 35.6997, lng: 51.3371 },
			json: true,
			disableFollowRedirect: true,
		},
	]);
	const credential = new NeshanApi();
	assert.equal(credential.name, calls[0].credential);
	assert.deepEqual(credential.authenticate.properties, {
		headers: { 'Api-Key': '={{$credentials.apiKey}}' },
	});
	assert.equal(credential.properties[0].typeOptions.password, true);
	assert.equal(credential.properties[0].required, true);
});

test('accepts zero, negative coordinates, and both inclusive bounds', async () => {
	const { calls, run } = harness([
		{ latitude: 0, longitude: ' 0 ' },
		{ latitude: -90, longitude: 180 },
		{ latitude: '90', longitude: '-180' },
	]);
	const [output] = await run();
	assert.deepEqual(calls.map(({ qs }) => qs), [
		{ lat: 0, lng: 0 },
		{ lat: -90, lng: 180 },
		{ lat: 90, lng: -180 },
	]);
	assert.deepEqual(output.map(({ pairedItem }) => pairedItem.item), [0, 1, 2]);
});

test('rejects missing, nonnumeric, nonfinite, and out-of-range inputs before HTTP', async () => {
	for (const [field, limit] of [['latitude', 90], ['longitude', 180]]) {
		for (const value of [
			undefined, null, '', '  ', 'north', true, false, NaN, Infinity, '-Infinity',
			[], {}, limit + 0.01, -limit - 0.01,
		]) {
			const { calls, run } = harness([{ latitude: 0, longitude: 0, [field]: value }]);
			const message = new RegExp(`^${field} must be a number`, 'i');
			await assert.rejects(run, { name: 'NodeOperationError', message });
			assert.equal(calls.length, 0);
		}
	}
});

test('reports a safe HTTP error even when the underlying error contains request data', async () => {
	const { calls, run } = harness([{ latitude: 1, longitude: 2 }], {
		request: async () => {
			throw new Error('Synthetic private request details');
		},
	});
	await assert.rejects(run, (error) => {
		assert.ok(error instanceof NodeApiError);
		assert.equal(error.message, 'Neshan reverse geocode request failed');
		assert.doesNotMatch(JSON.stringify(error), /Synthetic private/);
		return true;
	});
	assert.equal(calls.length, 1);
});

test('rejects unsuccessful statuses and malformed responses', async () => {
	for (const [response, message] of [
		[{ status: 'NO_RESULT', formatted_address: 'ignored' }, 'Neshan did not return an OK status'],
		[{ status: 'OK' }, 'Neshan response did not include an address'],
		[{ status: 'OK', formatted_address: ' ' }, 'Neshan response did not include an address'],
		[[], 'Unexpected Neshan response'],
		[null, 'Unexpected Neshan response'],
		['not JSON', 'Unexpected Neshan response'],
		[{}, 'Unexpected Neshan response'],
	]) {
		const { calls, run } = harness([{ latitude: 1, longitude: 2 }], {
			request: async () => response,
		});
		await assert.rejects(run, (error) => error instanceof NodeOperationError && error.message === message);
		assert.equal(calls.length, 1);
	}
});

test('continues after per-item validation, HTTP, and status errors and preserves item links', async () => {
	const first = { status: 'OK', formatted_address: 'Public landmark A' };
	const last = { status: 'OK', formatted_address: 'Public landmark B' };
	const { calls, run } = harness(
		[
			{ latitude: 1, longitude: 10 },
			{ latitude: '', longitude: 20 },
			{ latitude: 3, longitude: 30 },
			{ latitude: 4, longitude: 40 },
			{ latitude: 5, longitude: 50 },
		],
		{
			continueOnFail: true,
			request: async ({ qs }) => {
				if (qs.lat === 3) throw new Error('Synthetic upstream failure');
				if (qs.lat === 4) return { status: 'NO_RESULT' };
				return qs.lat === 1 ? first : last;
			},
		},
	);
	assert.deepEqual(await run(), [[
		{ json: first, pairedItem: { item: 0 } },
		{ json: { error: 'Latitude must be a number between -90 and 90' }, pairedItem: { item: 1 } },
		{ json: { error: 'Neshan reverse geocode request failed' }, pairedItem: { item: 2 } },
		{ json: { error: 'Neshan did not return an OK status' }, pairedItem: { item: 3 } },
		{ json: last, pairedItem: { item: 4 } },
	]]);
	assert.deepEqual(calls.map(({ qs }) => qs), [
		{ lat: 1, lng: 10 }, { lat: 3, lng: 30 }, { lat: 4, lng: 40 }, { lat: 5, lng: 50 },
	]);
});
