# TRACE

An interactive map of AWS services and their security controls. Follow a connection to its AWS documentation, check the evidence available for a service, or work through an incident scenario.

**[Open TRACE →](https://anonx00.github.io/trace/)**

[![TRACE: follow the thread through connected AWS services](docs/first-trace.png)](https://anonx00.github.io/trace/)

## Across the atlas

The shared ivory and forest palette now extends through domain and service maps, investigations, the service library, evidence guides, coverage, sources, and search. Illustrated domain cards start with security questions; graph nodes and investigation stages use matching SVG emblems. Documented capabilities, scenario sequences, and editorial groupings retain their distinct labels.

| Domain overview | Service connections |
| --- | --- |
| ![Eight domains with introductory security questions](docs/atlas-overview.png) | ![S3 connections and sourced research](docs/atlas-service.png) |

[Investigation preview](docs/atlas-investigation.png) ? [Mobile evidence preview](docs/atlas-evidence-mobile.png)

The responsive layout switches to a vertical flow on smaller screens. The focused browser test checks three outcomes at seven widths, connector attachment, text containment, keyboard navigation, pause/resume, reduced motion, and cleanup across routes. Diagram interaction references: [React Flow animated edges](https://reactflow.dev/examples/edges/animating-edges); implementation uses the site's existing native SVG and JavaScript stack.

## Explore

New to AWS security? Start with **Take your first trace**: a four-step, source-linked introduction to IAM permissions, STS sessions, S3 access, and CloudTrail evidence. Each concept includes a practical check, a revealable answer, and a route into the full service research. The selected step survives refresh and can be shared with a URL such as `#/?learn=sts`.

The opening illustration links directly to eight service pages and uses documented catalog relationships. It is an educational map; motion illustrates connections. Each service page also begins with a plain-language introduction and shortcuts to its evidence and defensive controls.

The map includes **40 services**, **49 documented relationships**, **28 reviewed community detections**, and **21 incident scenarios**.

- **Domains:** start with identity, workloads, data, networking, detection, response, supply chain, or investigation.
- **Services:** select a node for security context, rule-backed attack cases, telemetry requirements, tuning notes, controls, and documentation. Select a connection to see why it exists.
- **Stories:** search by service, scenario, or MITRE ID and filter by domain. Follow numbered service stages, switch between threat context, evidence, and defense, or compare evidence across the sequence.
- **Path discovery:** combine domain, service, and rule-mapping filters; sort by stage count, reference count, or title; switch between illustrated cards and a compact index. Global search also returns scenarios and their evidence terms.
- **Coverage:** compare imported AWS topics, documented links, research paths, reviewed rule mappings, and direct service research across all 40 services. Filter for missing mappings or select a domain. Counts describe TRACE's research collections, not the security of an AWS account.
- **Evidence:** six AWS-sourced collection guides explain prerequisites and limits for CloudTrail event history, data events, VPC Flow Logs, EKS control-plane logs, Lambda logs, and S3 access logs. The same guides appear on mapped service evidence tabs, with source links and a review date.
- **Current intel:** approved AWS security changes and attributed threat research appear only on explicitly mapped service nodes, with defensive checks, original sources, review dates, and expiry dates.

Ctrl/Cmd+K opens search. **Reading view** puts the notes first; **Focus graph** gives the map more room. Saved services stay in your browser.

Pages share a responsive reading layout. Service notes come before the graph on phones. Investigation pages include section navigation, expandable full stage notes, and keyboard-accessible stage controls (arrow keys, Home, and End).

Graph cards show service names and relationship labels, with the full explanation and sources in the connection notes. Hover or focus a card to highlight its link; use arrow keys to move between nodes. The service atlas groups nodes by domain and switches to a readable index on smaller screens. Sources and investigations share section shortcuts and the same reading controls.

## Sources

AWS documentation supports the service relationships. Incident scenarios draw on MITRE ATT&CK, controlled AWS attack labs, AWS incident-response playbooks, and the research linked on the [Sources page](https://anonx00.github.io/trace/#/sources). Community detection cards link to their exact [detections.ai](https://detections.ai/detections?q=AWS) pages and, where reviewed, commit-pinned upstream Sigma rules.

The service research layer maps 36 TRACE nodes to exact [HackTricks Cloud AWS service pages](https://cloud.hacktricks.wiki/en/pentesting-cloud/aws-security/aws-services/index.html), reviewed against source commit [`4fa4b2f`](https://github.com/HackTricks-wiki/hacktricks-cloud/tree/4fa4b2f11915ab60ffbd7df5c8c96579aad5b023). IAM Identity Center, AWS Backup, AWS Fargate, and Amazon OpenSearch Service remain explicit gaps because no direct service page was found; neighboring material is not used as a substitute.

The attack-research index also includes commit-pinned references from [OffensiveCloud](https://github.com/lutzenfried/OffensiveCloud/tree/main/AWS), the [AWS Detection Engineering Lab](https://github.com/JpsBookOfLife/aws-detection-engineering-lab/tree/main/detections), and [Awesome AWS Security](https://github.com/jassics/awesome-aws-security). The lab's eight native CloudWatch metric-filter files are listed as research references rather than presented as detections.ai community cards.

**Detection catalog.** Each service's Detections tab lists AWS rules from the [Rulehound MITRE ATT&CK detection catalog](https://docs.google.com/spreadsheets/d/1P47cptGeHkjCbmeWXQ7wiQavjTa6DgeZxRW9H6hC4sY/htmlview): Sigma, Elastic, Splunk, Panther, and Anvilogic rules, about 800 of the catalog's 12,000. They sit below TRACE's reviewed rules and are labelled as imported, not reviewed. Each rule links to its source file and shows the keyword that mapped it to the service. Rules for services TRACE doesn't map yet, such as Bedrock and SES, are listed on the Sources page. The `Refresh Rulehound AWS detections` workflow runs daily at 09:30 UTC. It reads every tab, rebuilds `generated/rulehound-aws.json` with `scripts/import_rulehound.py`, validates it, and commits and redeploys only when the AWS rule set changes. It refuses to publish if the rule count drops by more than 20%.

**Field commands and counters.** Each service's Intel tab groups copied attack commands by phase: from outside, identify, enumerate, reach credentials and data, escalate, and tools. Every command group names its source. A group that has an AWS-documented defense links to it in the Defense tab, where each counter card cites exactly one AWS page and gives a check or fix command. There are 18 counters across 15 services.

- RayRT's [AWS Pentesting Cheatsheet](https://rayrt.gitlab.io/posts/AWS-Pentest-Cheatsheet/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)): 71 commands, with TRACE's corrections listed.
- The [Pentest Book AWS page](https://www.pentest-book.com/enumeration/cloud/aws) by six2dez, at commit [`fef2fe7`](https://github.com/six2dez/pentest-book/blob/fef2fe741876d7bd6552f93ca10998fbfa7070c7/enumeration/cloud/aws.md): 103 commands and tool invocations under TRACE's labels. That repository publishes no license, so the author's prose stays behind section links.
- [HackTricks Cloud's AWS Pentesting page](https://cloud.hacktricks.wiki/en/pentesting-cloud/aws-security/index.html), at commit [`2191a33`](https://github.com/HackTricks-wiki/hacktricks-cloud/blob/2191a33356076d0232462d44a0556d8ccf4f18f5/src/pentesting-cloud/aws-security/README.md): whoami, privilege-escalation, and organization commands, plus the **Field methodology** section on the Sources page. That section has six steps from first credential to organization, what defenders see, the tool catalog, labs, and commands that query no TRACE node.

CloudFormation node enrichment was prompted by three rows in the MIT-labeled [Cybersecurity Attack Dataset](https://huggingface.co/datasets/savaniDhruv/Cybersecurity_Attack_Dataset/tree/878cd3b46278018e17a1aa9333ff67896fe5fa03); one resulting field note uses row 10297 as its discovery prompt. TRACE treats that undocumented, mixed simulated corpus as discovery input only: it pins the reviewed revision and file hash, imports none of its prose or detection logic, corrects unsupported claims, and publishes only mechanics independently verified against claim-specific AWS and MITRE sources. The measurements, retained row IDs, and explicit rejects are preserved in the [dataset review](docs/cybersecurity-attack-dataset-review.md).

TRACE preserves native rule language instead of translating everything into generic SQL. Each detection records its contributor, collection, MITRE mapping, telemetry dependency, and tuning guidance. The UI distinguishes exact upstream selections from publisher summaries and leaves unmapped services visible as coverage gaps.

Time-sensitive intelligence is built from 13 allowlisted, credential-free AWS and cloud-security feeds. Feed entries first enter a review-only candidate file; they are never published automatically. The public snapshot contains concise plain-text summaries, explicit service-mapping reasons, defensive checks, and no raw article bodies. Expired items disappear from service nodes, and a snapshot older than 14 days is suppressed rather than presented as current. The [Sources page](https://anonx00.github.io/trace/#/sources) shows the active provenance index and the next refresh boundary.

Capability links, scenario sequences, and navigation groupings have separate labels. TRACE describes possible relationships; it does not inspect your AWS account or show live incidents.

## Run it

Requires Node.js. There are no npm dependencies.

```sh
git clone https://github.com/anonx00/trace.git
cd trace
npm start
```

Open http://127.0.0.1:4173.

## Development

The frontend is plain JavaScript, CSS, and SVG. The background uses WebGPU where available, with a Canvas 2D fallback. Fonts are included in the repository.

The workspace uses connected domain cards, compact page headers, and a stage navigator beside each investigation's evidence panel. Path filters and selected scenario stages are represented in the URL, so browser Back and shared links preserve context. Invalid links provide search and recovery navigation.

<details>
<summary>Connect the Copilot cloud agent to AWS documentation</summary>

In **Settings → Copilot → Model Context Protocol (MCP)**, save this repository configuration:

```json
{
  "mcpServers": {
    "aws-documentation": {
      "type": "local",
      "command": "uvx",
      "args": [
        "awslabs.aws-documentation-mcp-server@1.2.1"
      ],
      "env": {
        "FASTMCP_LOG_LEVEL": "ERROR",
        "AWS_DOCUMENTATION_PARTITION": "aws"
      },
      "tools": [
        "search_documentation",
        "read_documentation",
        "read_sections",
        "search_table",
        "recommend"
      ]
    }
  }
}
```

The repository's Copilot setup workflow installs `uvx`; this server needs no AWS credentials or Agents secrets. GitHub and Playwright MCP servers remain available through GitHub's built-in integrations.

The AWS documentation tools are read-only. The current upstream package does not publish MCP's `annotations.readOnlyHint`, so GitHub may exclude these tools from Copilot code review while still making them available to the Copilot cloud agent.

</details>

<details>
<summary>Run the checks</summary>

Keep `npm start` running in another terminal.

The release checks also use the built site on port 4174. Run `npm run build`, then start `PORT=4174 node server.mjs --dist` in another terminal (PowerShell: `$env:PORT='4174'; node server.mjs --dist`). The build versions every JS/CSS asset and its imports together so a new page cannot load a cached router from an earlier release.

```sh
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
npm run check
python scripts/test_import_docs.py
npm run test:scenarios
npm run test:detections
npm run test:hacktricks
npm run test:cheatsheets
npm run test:rulehound
npm run test:commands
npm run test:ui
npm run test:first-trace
npm run test:connections
npm run test:motion
npm run test:mind
npm run test:reader
npm run test:research
npm run test:workspace
npm run test:visual
npm run test:news
npm run test:news-ui
```

</details>

<details>
<summary>Refresh reviewed AWS security news</summary>

```sh
npm run import:news
```

This fetches only the endpoints in `scripts/news_sources.json` and writes pending records to `generated/news-candidates.json`. Review a candidate’s source and service mappings, replace its automated `basis`, change each confirmed mapping method to `editorial-review`, and add sourced `whyItMatters` plus defensive `checks`. Then promote selected IDs:

```sh
python scripts/import_news.py --promote <candidate-id>
npm run test:news
```

The daily `Refresh AWS security news` workflow performs the same fetch, prunes expired approved items, and updates a dedicated pull-request branch. Candidate discovery never merges itself into the published snapshot. A repository maintainer bootstraps the first pull request; later runs update that same branch without granting Actions repository-wide permission to approve pull requests.

</details>

<details>
<summary>Refresh the documentation index</summary>

```sh
python -m pip install -r requirements.txt
python scripts/import_docs.py --refresh
```

The importer saves headings, source URLs, short excerpts, and fetch dates in `generated/docs.json`. Downloaded HTML stays in `.cache/`. Review source changes before editing the security notes.

</details>

`npm run build` writes the site to `dist/`. [GitHub Actions](https://github.com/anonx00/trace/actions/workflows/pages.yml) checks pull requests and deploys successful pushes to `main`.

---

[anonx00](https://github.com/anonx00) · Not affiliated with AWS.
