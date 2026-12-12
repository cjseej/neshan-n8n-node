import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class NeshanApi implements ICredentialType {
	name = 'neshanApi';
	displayName = 'Neshan API';
	icon = {
		light: 'file:../nodes/Neshan/neshan.svg',
		dark: 'file:../nodes/Neshan/neshan.dark.svg',
	} as const;
	documentationUrl = 'https://platform.neshan.org/docs/api/search-category/reverse-geocoding/';
	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
		},
	];
	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: { headers: { 'Api-Key': '={{$credentials.apiKey}}' } },
	};

	test: ICredentialTestRequest = {
		request: {
			method: 'GET',
			url: 'https://api.neshan.org/v5/reverse',
			qs: { lat: 35.6997, lng: 51.3371 },
		},
	};
}
