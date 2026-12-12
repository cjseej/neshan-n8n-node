import type {
	IExecuteFunctions,
	IDataObject,
	INode,
	INodeExecutionData,
	INodeProperties,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

function parseCoordinate(value: unknown, limit: number): number | undefined {
	if (typeof value !== 'number' && (typeof value !== 'string' || value.trim() === '')) {
		return undefined;
	}

	const coordinate = Number(value);
	return Number.isFinite(coordinate) && Math.abs(coordinate) <= limit ? coordinate : undefined;
}

function isResponseObject(value: unknown): value is IDataObject {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isGeocodeMatch(value: unknown): boolean {
	if (!isResponseObject(value) || !isResponseObject(value.location)) return false;

	const { latitude, longitude } = value.location;
	return (
		typeof latitude === 'number' &&
		parseCoordinate(latitude, 90) !== undefined &&
		typeof longitude === 'number' &&
		parseCoordinate(longitude, 180) !== undefined
	);
}

function getReverseQuery(context: IExecuteFunctions, errorNode: INode, itemIndex: number) {
	let latitude: unknown;
	let longitude: unknown;
	try {
		const options = { skipValidation: true };
		latitude = context.getNodeParameter('latitude', itemIndex, '', options);
		longitude = context.getNodeParameter('longitude', itemIndex, '', options);
	} catch {
		throw new NodeOperationError(errorNode, 'Could not evaluate coordinate inputs', { itemIndex });
	}

	const lat = parseCoordinate(latitude, 90);
	const lng = parseCoordinate(longitude, 180);
	if (lat === undefined || lng === undefined) {
		const message =
			lat === undefined
				? 'Latitude must be a number between -90 and 90'
				: 'Longitude must be a number between -180 and 180';
		throw new NodeOperationError(errorNode, message, { itemIndex });
	}
	return { lat, lng };
}

function getGeocodeQuery(context: IExecuteFunctions, errorNode: INode, itemIndex: number) {
	let value: unknown;
	try {
		value = context.getNodeParameter('address', itemIndex, '', { skipValidation: true });
	} catch {
		throw new NodeOperationError(errorNode, 'Could not evaluate address input', { itemIndex });
	}

	if (typeof value !== 'string' || !value.trim()) {
		throw new NodeOperationError(errorNode, 'Address must be a nonblank string', { itemIndex });
	}
	return { json: JSON.stringify({ address: value.trim() }) };
}

const coordinateInputs: INodeProperties[] = [
	{
		displayName: 'Latitude',
		name: 'latitude',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show: { operation: ['reverseGeocode'] } },
		description: 'Latitude in decimal degrees, from -90 to 90',
	},
	{
		displayName: 'Longitude',
		name: 'longitude',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show: { operation: ['reverseGeocode'] } },
		description: 'Longitude in decimal degrees, from -180 to 180',
	},
];

export class Neshan implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Neshan',
		name: 'neshan',
		icon: { light: 'file:neshan.svg', dark: 'file:neshan.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{ $parameter.operation === "geocode" ? "Geocode" : "Reverse Geocode" }}',
		description: 'Convert between addresses and coordinates with Neshan',
		defaults: { name: 'Neshan' },
		usableAsTool: undefined,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'neshanApi', required: true }],
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Geocode',
						value: 'geocode',
						action: 'Convert an address to coordinates',
					},
					{
						name: 'Reverse Geocode',
						value: 'reverseGeocode',
						action: 'Convert coordinates to an address',
					},
				],
				default: 'reverseGeocode',
			},
			...coordinateInputs,
			{
				displayName: 'Address',
				name: 'address',
				type: 'string',
				default: '',
				required: true,
				displayOptions: { show: { operation: ['geocode'] } },
				description: 'The address to convert to coordinates',
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const output: INodeExecutionData[] = [];
		const { id, name, type, typeVersion, position } = this.getNode();
		const errorNode = { id, name, type, typeVersion, position, parameters: {} };

		for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
			const pairedItem = { item: itemIndex };
			try {
				const operation = this.getNodeParameter('operation', itemIndex, 'reverseGeocode');
				if (operation !== 'geocode' && operation !== 'reverseGeocode') {
					throw new NodeOperationError(errorNode, 'Unsupported Neshan operation', {
						itemIndex,
					});
				}

				const isGeocode = operation === 'geocode';
				const qs = isGeocode
					? getGeocodeQuery(this, errorNode, itemIndex)
					: getReverseQuery(this, errorNode, itemIndex);

				let response: unknown;
				try {
					response = await this.helpers.httpRequestWithAuthentication.call(this, 'neshanApi', {
						method: 'GET',
						url: isGeocode
							? 'https://api.neshan.org/geocoding/v1'
							: 'https://api.neshan.org/v5/reverse',
						qs,
						...(isGeocode && { headers: { 'Content-Type': 'application/json' } }),
						json: true,
						disableFollowRedirect: true,
					});
				} catch {
					throw new NodeApiError(
						errorNode,
						{},
						{
							message: isGeocode
								? 'Neshan geocode request failed'
								: 'Neshan reverse geocode request failed',
							itemIndex,
						},
					);
				}

				if (isGeocode) {
					if (
						!isResponseObject(response) ||
						!Array.isArray(response.items) ||
						!response.items.every(isGeocodeMatch)
					) {
						throw new NodeOperationError(errorNode, 'Unexpected Neshan geocode response', {
							itemIndex,
						});
					}
					output.push({ json: response, pairedItem });
					continue;
				}

				if (!isResponseObject(response) || typeof response.status !== 'string') {
				throw new NodeOperationError(errorNode, 'Unexpected Neshan response', { itemIndex });
				}
				if (response.status !== 'OK') {
				throw new NodeOperationError(errorNode, 'Neshan did not return an OK status', {
						itemIndex,
					});
				}
				if (typeof response.formatted_address !== 'string' || !response.formatted_address.trim()) {
				throw new NodeOperationError(errorNode, 'Neshan response did not include an address', {
						itemIndex,
					});
				}

				output.push({ json: response, pairedItem });
			} catch (error: unknown) {
				const safeError =
					error instanceof NodeApiError || error instanceof NodeOperationError
						? error
						: new NodeOperationError(errorNode, 'Neshan lookup failed', { itemIndex });
				if (!this.continueOnFail()) throw safeError;
				output.push({ json: { error: safeError.message }, pairedItem });
			}
		}

		return [output];
	}
}
