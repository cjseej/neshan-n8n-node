# Neshan Geocoding

The `n8n-nodes-neshan` community package exposes one node, **Neshan**, with **Geocode** and **Reverse Geocode** operations. Reverse Geocode remains the default so existing workflows without an operation keep their behavior. The programmatic implementation controls per-item validation, output pairing, and safe error reporting.

## Reverse Geocode API contract

Source: [Neshan reverse geocoding documentation](https://platform.neshan.org/docs/api/search-category/reverse-geocoding/).

The documentation page timed out during implementation. The table records the supplied contract, which could not be independently checked against the current page. No live API request was made.

| Part | Value |
| --- | --- |
| Method and URL | `GET https://api.neshan.org/v5/reverse` |
| Query | `lat` is latitude; `lng` is longitude |
| Authentication | `Api-Key` header from the `Neshan API` credential |
| Success | JSON object with `status` equal to `"OK"` and complete address in `formatted_address` |

## Geocode API contract

Source: [Neshan geocoding documentation](https://li.neshan.org/docs/api/search-category/geocoding/).

| Part | Value |
| --- | --- |
| Method and URL | `GET https://api.neshan.org/geocoding/v1` (standard service) |
| Query | `json` is a serialized object with one required string field, `address` |
| Headers | `Content-Type: application/json`; `Api-Key` from the `Neshan API` credential |
| Success | JSON object with an `items` array; each match has numeric `location.latitude` and `location.longitude` |

## Acceptance criteria

1. Latitude and Longitude are required and accept expressions, finite numbers, and nonblank numeric strings. Both ranges are inclusive: latitude `[-90, 90]`, longitude `[-180, 180]`. Zero and negative numbers are valid. Missing, blank, nonnumeric, Boolean, null, nonfinite, and out-of-range inputs make no HTTP request for the affected item.
2. The authenticated helper makes a GET to the fixed URL; neither the key nor coordinates are embedded in the URL string. Latitude and longitude map to distinct query keys. The credential key is required and masked.
3. A successful response is emitted as received, with `pairedItem` pointing to the original input index. Missing optional fields stay absent. Reverse Geocode requires an object with `status: "OK"` and a nonblank string `formatted_address`.
4. Input, HTTP, and invalid response errors stop the node by default. Under n8n's continue behavior, the affected item yields a paired `error` result and later inputs are processed. Error messages omit credentials, headers, input values, request URLs, and raw HTTP errors.
5. Geocode requires a nonblank address string. It sends no HTTP request for invalid input. It returns the full response with all candidates in the original order. An empty `items` array is preserved; a malformed payload or a match without valid numeric coordinates is an error.
6. Mock tests cover both request shapes, inclusive ranges, invalid input, HTTP failures, invalid responses, and output pairing after failures. A package dry run must include both compiled classes, their metadata and the icons, with no private data or local configuration files.

Geocoding Plus, optional geocoding filters, routing, place search, triggers, webhooks, caching, and publishing are outside the scope of the current implementation. See the [README roadmap](README.md#roadmap) for proposed API additions.
