# n8n-nodes-neshan

Use the **Neshan** community node to convert addresses to coordinates and coordinates to addresses in n8n. The node returns the full Neshan response and links each output to its original input item.

## Contents

- [Installation](#installation)
- [Available operations](#available-operations)
- [Authentication](#authentication)
- [Troubleshooting](#troubleshooting)
- [Roadmap](#roadmap)
- [Resources](#resources)
- [License](#license)

## Installation

On a self-hosted n8n instance, an Owner or Admin can install the published package:

1. Open **Settings → Community Nodes → Install**.
2. Enter `n8n-nodes-neshan` in the npm package name field.
3. Acknowledge n8n's notice about community code and select **Install**.
4. In the workflow editor, add a node and search for **Neshan**.

The n8n server needs access to the npm registry. Unverified community packages can be installed from npm on self-hosted n8n; n8n Cloud requires n8n verification. See the [n8n installation guide](https://docs.n8n.io/integrations/community-nodes/installation/).

## Available operations

| Operation | Input | Where to find the result |
| --- | --- | --- |
| **Geocode** | Address | Each match in `items` has `location.latitude` and `location.longitude`. |
| **Reverse Geocode** (default) | Latitude and Longitude in decimal degrees | The complete address is in `formatted_address`. |

## Authentication

1. Obtain an API key from the Neshan platform with access to the operation you want to run.
2. Add a **Neshan API** credential in n8n, enter the key in the masked **API Key** field, and save it.
3. Select that credential in the **Neshan** node.

n8n sends the key in the `Api-Key` header. The built-in credential check calls the Reverse Geocode endpoint with public landmark coordinates, so that check requires access to Reverse Geocode even if the workflow uses Geocode.

## Troubleshooting

- **Geocode returned `items: []`:** The request succeeded but found no matches. Try a more specific address and check for a match before reading coordinates.
- **The credential check failed:** Check that the Neshan key has access to Reverse Geocode. For a failed Geocode request, check access to Geocode as well.
- **One item stops the workflow:** The default **On Error** setting stops on an error. Select **Continue** to process later items and handle the failed item's `error` field, or **Continue (using error output)** to route errors separately.

## Roadmap
- [x] [Reverse Geocode](https://li.neshan.org/docs/api/search-category/reverse-geocoding/) — convert coordinates to an address.
- [x] [Geocode](https://li.neshan.org/docs/api/search-category/geocoding/) — convert an address to candidate coordinates.
- [ ] [Get Route](https://li.neshan.org/docs/api/routing-category/routing/) — get directions, travel time, and distance with live traffic.
- [ ] [Search Places](https://li.neshan.org/docs/api/search-category/search/) — find places by name near a reference point. Access requires activation by Neshan support.
- [ ] [Distance Matrix](https://li.neshan.org/docs/api/routing-category/distance-matrix/) — compare travel times and distances across multiple origins and destinations.
- [ ] [Nearby Search](https://li.neshan.org/docs/api/search-category/nearby/) — find places by category within a radius.
- [ ] [Get Place Details](https://li.neshan.org/docs/api/search-category/poi-details/) — look up details using a `poiHash` from search results.
- [ ] [Get Remaining Charge](https://li.neshan.org/docs/api/account-category/remaining-charge/) — check account credit for low-balance alerts.
- [ ] [List Active Services](https://li.neshan.org/docs/api/account-category/services/) — check which services an API key can access.
- [ ] [Optimize Stop Order (TSP)](https://li.neshan.org/docs/api/routing-category/tsp/) — order delivery or service stops.
- [ ] [Service Area](https://li.neshan.org/docs/api/routing-category/isochrone/) — get the area reachable within a given travel time or distance.
- [ ] [Geocode filters and Geocoding Plus](https://li.neshan.org/docs/api/search-category/geocoding/) — narrow address matches by area.
- [ ] [List Regions](https://li.neshan.org/docs/api/search-category/region/) — look up provinces and counties.
- [ ] [Static Map](https://li.neshan.org/docs/api/static-map-category/static-map/) and [Static Map Arc](https://li.neshan.org/docs/api/static-map-category/static-map-arc/) — generate a map image for a message or report.
- [ ] [Fleet Optimization (VRP)](https://li.neshan.org/docs/api/routing-category/logistic/) — assign stops and routes across vehicles.
- [ ] [Map Matching](https://li.neshan.org/docs/api/routing-category/map-matching/) — align GPS tracks to roads.
- [ ] Additional routing modes — [no traffic](https://li.neshan.org/docs/api/routing-category/noTraffic-routing-api/), [predictive](https://li.neshan.org/docs/api/routing-category/routing-historical/), [typical traffic](https://li.neshan.org/docs/api/routing-category/routing_typical/), and [pedestrian](https://li.neshan.org/docs/api/routing-category/routing_pedestrian/).

## Resources

- [Neshan API](https://li.neshan.org/api/)
- [n8n community node installation](https://docs.n8n.io/integrations/community-nodes/installation/gui-install/)

## License

This package is licensed under the [MIT License](https://opensource.org/license/mit).
