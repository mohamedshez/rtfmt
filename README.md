<div align="center">

<img src="frontend/images/logo.png" alt="Site logo" height="112">

# 🌊 Real Time Flood Monitoring Tool

**Pick a station. See how the water moved in the last 24 hours.**

![jQuery 3.6](https://img.shields.io/badge/jQuery-3.6-1d8fc1?style=flat-square&labelColor=0b3d5c&logo=jquery&logoColor=white)
![Bootstrap 5.1](https://img.shields.io/badge/Bootstrap-5.1-1d8fc1?style=flat-square&labelColor=0b3d5c&logo=bootstrap&logoColor=white)
![Chart.js 3.6](https://img.shields.io/badge/Chart.js-3.6-1d8fc1?style=flat-square&labelColor=0b3d5c&logo=chartdotjs&logoColor=white)
![JavaScript no build](https://img.shields.io/badge/JavaScript-no_build-1d8fc1?style=flat-square&labelColor=0b3d5c&logo=javascript&logoColor=white)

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

RTFMT shows river and sea levels in England, using open data from the Environment Agency. Choose a monitoring station to get a line chart of its readings and a table of the same numbers, taken every 15 minutes.

| Light | Dark |
| :---: | :---: |
| <img src="frontend/images/white_rt.png" alt="Flood tool in light mode, with a chart of a tidal station" width="330"> | <img src="frontend/images/dark_rt.png" alt="Flood tool in dark mode, with the same chart" width="330"> |

## Upstream to downstream

```mermaid
flowchart LR
    E["Environment Agency<br/>flood-monitoring API"] -->|"first 200 stations"| S["Station list"]
    S -->|"you choose one"| R["Readings from<br/>the last 24 hours"]
    R --> C["Line chart"]
    R --> T["Table"]
```

- There is no server, account or API key. Your browser asks the Environment Agency directly.
- Stations are listed by catchment name, so some names appear more than once. Stations without one show as `N/A`.
- Your light or dark choice is remembered.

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

The old Netlify and AWS demos are offline.

## Planned

| | Change | Why |
| :---: | --- | --- |
| 🎨 | A more presentable interface, using a simple jQuery library | The current page is plain |
| ▲ | Hosting on Vercel instead of Netlify | The Netlify site is offline |
| 🔒 | Call the API over `https` | Browsers can block its `http` requests on a secure site, so this has to come with the move |

## Where things are

| File | Job |
| --- | --- |
| [`frontend/index.html`](frontend/index.html) | The page |
| [`frontend/js/app.js`](frontend/js/app.js) | Fetches the data, fills the table and draws the chart |
| [`frontend/css/demo.css`](frontend/css/demo.css) | Light and dark themes |

## Data credit

This uses Environment Agency flood and river level data from the real-time data API (Beta). The data is open, needs no registration, and is under the [Open Government Licence](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). [API documentation](https://environment.data.gov.uk/flood-monitoring/doc/reference)
