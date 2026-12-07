<div align="center">

<img src="frontend/images/logo.svg" alt="Site logo" height="112">

# 🌊 Real Time Flood Monitoring Tool

**Pick a station. See how the water moved in the last 24 hours.**

![jQuery 4.1](https://img.shields.io/badge/jQuery-4.1-1d8fc1?style=flat-square&labelColor=0b3d5c&logo=jquery&logoColor=white)
![jQuery UI 1.14](https://img.shields.io/badge/jQuery_UI-1.14-1d8fc1?style=flat-square&labelColor=0b3d5c&logo=jqueryui&logoColor=white)
![Chart.js 4.6](https://img.shields.io/badge/Chart.js-4.6-1d8fc1?style=flat-square&labelColor=0b3d5c&logo=chartdotjs&logoColor=white)
![JavaScript no build](https://img.shields.io/badge/JavaScript-no_build-1d8fc1?style=flat-square&labelColor=0b3d5c&logo=javascript&logoColor=white)

**[rtfmt.shez.app](https://rtfmt.shez.app)**

</div>

```text
 metres
  1.5 ┤
  1.0 ┤●                                       high water
  0.5 ┤  ●                  ●  ●            ●
  0.0 ┤~~~~~●~~~~~~~~~~~~●~~~~~~~~●~~~~~~●~~~~~~~~~~~~~
 -0.5 ┤        ●      ●              ●
 -1.0 ┤           ●                            low water
      └────────────────────────────────────────────────
       yesterday                                    now
```

<sub>A sketch of a tidal station, not live data.</sub>

RTFMT shows river and sea levels in England, using open data from the Environment Agency. Search about 2,500 monitoring stations by river, town or name. Each one gets a gauge board showing the water now, a chart of the last 24 hours and a table of the same readings, usually taken every 15 minutes.

| Light | Dark |
| :---: | :---: |
| <img src="docs/light.jpg" alt="Tower Pier in the light theme, with a gauge board and a tide chart" width="400"> | <img src="docs/dark.jpg" alt="Tower Pier in the dark theme" width="400"> |

## Upstream to downstream

```mermaid
flowchart LR
    F["Station list<br/>saved in this repository"] -->|"you choose one"| R["Readings from<br/>the last 24 hours"]
    E["Environment Agency<br/>flood-monitoring API"] -->|"live, over https"| R
    R --> G["Gauge board"]
    R --> C["Line chart"]
    R --> T["Table"]
```

- There is no server, account or API key. Your browser asks the Environment Agency directly.
- The station list is saved here because the API can take ten seconds or more to send it. Readings are always live, and can take a while too.
- Where the Environment Agency publishes a usual range that fits the reading, the page says whether the water is above, within or below it.
- Each station has its own link, such as [`?station=0007`](https://rtfmt.shez.app/?station=0007) for Tower Pier.
- The page follows your system's light or dark theme, and remembers if you switch.

> [!WARNING]
> This is a demo. For real flood warnings, use [GOV.UK: check for flooding](https://www.gov.uk/check-flooding).

## Run it

You need [Node.js](https://nodejs.org). The libraries are already in the repository, so there is nothing to build:

```sh
git clone https://github.com/mohamedshez/rtfmt.git
cd rtfmt/frontend
npx live-server
```

Open <http://localhost:8080>.

To refresh the station list, run this from the repository root:

```sh
node scripts/build-stations.mjs
```

Vercel publishes the `frontend` folder as it is when `main` changes. There is no build, branches don't deploy, and changes outside `frontend` and `vercel.json` are skipped.

## Where things are

| File | Job |
| --- | --- |
| [`frontend/index.html`](frontend/index.html) | The page |
| [`frontend/js/app.js`](frontend/js/app.js) | Search, readings, gauge board and chart |
| [`frontend/css/app.css`](frontend/css/app.css) | Layout, and the light and dark themes |
| [`frontend/data/stations.json`](frontend/data/stations.json) | The saved station list |
| [`scripts/build-stations.mjs`](scripts/build-stations.mjs) | Refreshes that list |
| [`vercel.json`](vercel.json) | Hosting settings |

## Data credit

This uses Environment Agency flood and river level data from the real-time data API (Beta). The data is open, needs no registration, and is under the [Open Government Licence](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). [API documentation](https://environment.data.gov.uk/flood-monitoring/doc/reference)
