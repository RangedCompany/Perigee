import { createRoot } from "react-dom/client";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { BOT_LIMIT, botDifficulties, CONSTRUCTION_LIMIT, MAX_MS, RESEARCH_LIMIT, type Action, type Asset, type BuildingEffect, type Colony, type GalaxySystem,
  type Coordinates, type FleetMission, type Offer, type ResearchOffer, type RivalColony, type Snapshot, type SpyReport,
  type World, type WorldSummary } from "../../packages/shared/index.js";
import { fleetV1, flightMetrics, missionNames } from "../../packages/game-data/fleet.js";
import { serverFactors, universePresets, type PresetId } from "../../packages/game-data/universe-presets.js";
import { compactAmount, exactAmount as qty, roundRate } from "./amount.js";
import "./style.css";

const number = new Intl.NumberFormat("fr-FR");
const coords = ({galaxy, system, position}: Coordinates) => `${galaxy} : ${system} : ${position}`;
const resources = ["alloy", "silica", "volatiles"] as const;
const resourceNames = {alloy: "Alliage", silica: "Silice", volatiles: "Volatils", energy: "Énergie"};
const modifiers = {
  global_speed: "Vitesse générale", construction_speed: "Coefficient de construction",
  production_alloy: "Production d’alliage", production_silica: "Production de silice",
  production_volatiles: "Production de volatils", power_output: "Production d’énergie",
  power_demand: "Consommation d’énergie", building_cost: "Coût des bâtiments", storage: "Capacité de stockage",
};
const dimensions = [["galaxies", "Galaxies", 9, 1, 99], ["systems", "Systèmes par galaxie", 499, 1, 9999],
  ["positions", "Positions par système", 15, 1, 99], ["extra_fields", "Parcelles supplémentaires", 0, 0, 500],
  ["offline_limit_hours", "Plafond hors ligne (h)", "", 1, 8760]] as const;
const links = [
  ["overview", "◈", "Vue orbitale"], ["industry", "▥", "Ressources"], ["facilities", "⌂", "Installations"],
  ["production", "≡", "Rendements"], ["research", "⌬", "Recherche"], ["shipyard", "▤", "Chantier spatial"],
  ["fleet", "➤", "Flotte"], ["galaxy", "✧", "Galaxie"], ["journal", "≋", "Journal"],
  ["admin", "⌁", "Console"], ["setup", "+", "Nouvel univers"],
] as const;
type Send = (action: Action, data: Record<string, unknown>) => Promise<boolean>;
const serverFactorKeys = Object.keys(serverFactors) as (keyof typeof serverFactors)[];

function Multipliers({values}: {values: Record<keyof typeof serverFactors, string>}) {
  return <dl className="telemetry">{serverFactorKeys.map(key => <div key={key}>
    <dt>{serverFactors[key]}</dt><dd>×{values[key].replace(".", ",")}</dd></div>)}</dl>;
}

function rationalFloor(value: string) {
  const [numerator, denominator = "1"] = value.split("/");
  return BigInt(numerator) / BigInt(denominator);
}

function Amount({value}: {value: string | bigint}) {
  const exact = qty(value);
  const compact = compactAmount(value);
  return exact === compact ? exact : <span title={exact}>
    <span aria-hidden="true">{compact}</span><span className="sr-only">{exact}</span>
  </span>;
}

function SignedRate({value}: {value: string}) {
  const rate = roundRate(value);
  return <>{rate > 0n && "+"}{qty(rate)}</>;
}

function energyShortfall(value: string) {
  const [numerator, denominator = 1n] = value.split("/").map(BigInt);
  const tenths = (numerator * 10n + denominator - 1n) / denominator;
  return `−${qty(tenths / 10n)}${tenths % 10n ? `,${tenths % 10n}` : ""}`;
}

function duration(ms: number | null) {
  if (ms === null) return "Hors plage";
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, "0")).join(":");
}

function fillDelay(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  const days = Math.floor(seconds / 86400);
  if (!days) return duration(ms);
  const hours = Math.floor(seconds / 3600) % 24;
  const minutes = Math.floor(seconds / 60) % 60;
  return `${number.format(days)} j ${hours} h ${minutes} min`;
}

async function api<T>(path: string, data?: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/universes${path}`, {signal, ...(data === undefined ? {} : {
    method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(data),
  })});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Requête indisponible.");
  return result as T;
}

function Picture({art, id, type = "thumbnail"}: {art: Asset[]; id: string; type?: "thumbnail" | "optimized"}) {
  const asset = art.find(entry => entry.id === id);
  if (!asset || !["Integrated", "Validated"].includes(asset.status)) return null;
  return <img src={`/media/${asset[type]}`} alt="" loading="lazy"
    onError={event => {event.currentTarget.hidden = true;}} />;
}

function TileLabel({name, role}: {name: string; role: string}) {
  return <span className="tile-label">{name}<span className="tile-role">{role}</span></span>;
}

function ResourceIcon({resource}: {resource: BuildingEffect["resource"]}) {
  return <span className={`resource-icon ${resource}`} aria-hidden="true" />;
}

function Resources({colony}: {colony?: Colony}) {
  return <header className="resources" aria-label="Réserves de la colonie">
    {colony ? <>
      {resources.map((resource, index) => {
        const detail = colony.resource_details[index];
        const fill = detail.full_in_ms;
        const tooltip = `reserve-${resource}`;
        return <div className="reserve reserve-details" key={resource} tabIndex={0} aria-describedby={tooltip}>
          <ResourceIcon resource={resource} />
          <div><small>{resourceNames[resource]}</small><strong><Amount value={colony.stocks[index]} /></strong></div>
          {roundRate(detail.per_hour) !== 0n && <span className="income"><SignedRate value={detail.per_hour} />/h</span>}
          <div className="reserve-tooltip" role="tooltip" id={tooltip}>
            <dl><div><dt>En réserve</dt><dd>{qty(colony.stocks[index])}</dd></div>
              <div><dt>Production / h</dt><dd>{qty(roundRate(detail.per_hour))}</dd></div>
              <div><dt>Production / min</dt><dd>{qty(roundRate(detail.per_minute))}</dd></div>
              <div><dt>Capacité maximale</dt><dd>{qty(colony.capacity[index])}</dd></div>
              <div><dt>Plein dans</dt><dd>{fill === 0 ? "Plein" : fill === null
                ? (detail.per_hour.startsWith("-") ? "Réserve en baisse" : detail.per_hour === "0" ? "Production nulle" : "Indéterminé")
                : fillDelay(fill)}</dd></div>
            </dl><small>Au rythme actuel · temps simulé</small>
          </div>
        </div>;
      })}
      <div className="reserve"><ResourceIcon resource="energy" />
        <div><small>Énergie</small><strong><Amount value={rationalFloor(colony.power.generated)} />
          <small> / <Amount value={rationalFloor(colony.power.demand)} /></small></strong></div>
        {colony.power.demand !== "0" && <span className="income">{colony.power.efficiency} %</span>}</div>
    </> : <div className="header-title">Commandement orbital</div>}
  </header>;
}

function OperationsBar({page, movements, incoming}: {page: string; movements: number; incoming: number}) {
  const shortcuts = [
    {page: "journal", icon: "≋", label: "Historique des chantiers"},
    {page: "galaxy", icon: "✧", label: "Carte des systèmes"},
  ];
  const fleetStatus = incoming > 0 ? (incoming === 1 ? "1 attaque orbitale en approche" : `${incoming} attaques orbitales en approche`)
    : movements === 0 ? "Aucun mouvement de flotte" : movements === 1 ? "1 mouvement de flotte" : `${movements} mouvements de flotte`;
  return <nav className="operations-bar" aria-label="Raccourcis orbitaux">
    <div className="operations-shortcuts">{shortcuts.map(shortcut =>
      <a key={shortcut.page} href={`#${shortcut.page}`} title={shortcut.label} aria-label={shortcut.label}
        aria-current={page === shortcut.page ? "page" : undefined}><span aria-hidden="true">{shortcut.icon}</span></a>
    )}</div>
    <a className="operations-fleet" href="#fleet" aria-current={page === "fleet" ? "page" : undefined}
      data-moving={movements > 0 || incoming > 0} data-hostile={incoming > 0}>
      <span className="operations-signal" aria-hidden="true" />
      <span aria-live="polite" aria-atomic="true">{fleetStatus}</span>
      <span className="operations-arrow" aria-hidden="true">↗</span>
    </a>
  </nav>;
}

function Cost({values, label}: {values: string[]; label: string}) {
  return <ul className="costs" aria-label={label}>{resources.map((resource, index) => values[index] !== "0" &&
    <li key={resource} title={resourceNames[resource]}><ResourceIcon resource={resource} />
      <span className="sr-only">{resourceNames[resource]} </span><strong><Amount value={values[index]} /></strong></li>)}</ul>;
}

function useSimulatedTime(world: World, sampled: number, running: boolean) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (!running || world.paused) return;
    const timer = window.setInterval(() => setNow(performance.now()), 200);
    return () => window.clearInterval(timer);
  }, [running, world.paused]);
  return world.simulated_ms + (world.paused ? 0 : Math.max(0, now - sampled) * world.rate);
}

function QueuePanel({title, count, limit, total, listLabel, emptyLink, children}: {
  title: string; count: number; limit: number; total: string[]; listLabel: string; emptyLink?: ReactNode; children: ReactNode;
}) {
  return <section className="panel construction-queue"><h2>{title} <span>{count} / {limit}</span></h2>
    {count === 0 ? <div className="queue-body idle"><span>File vide</span>{emptyLink}</div> :
      <><ol className="queue-list" aria-label={listLabel}>{children}</ol>
        <div className="queue-total"><strong title="Inclut l’ordre en cours, déjà payé.">Coût total</strong>
          <Cost values={total} label="Coût total de la file" /></div></>}
  </section>;
}

function Queue({colony, send, now, showResourceLink = false}: {
  colony: Colony; send: Send; now: number; showResourceLink?: boolean;
}) {
  const event = colony.construction;
  const count = colony.queued.length + Number(Boolean(event));
  const remaining = (date: number) => duration(date - now);
  const name = (id: string) => colony.buildings.find(item => item.id === id)?.name ?? id;
  return <QueuePanel title="File de construction" count={count} limit={CONSTRUCTION_LIMIT}
    total={colony.construction_total} listLabel="Chantiers programmés"
    emptyLink={showResourceLink && <a href="#industry">Ouvrir les ressources ↗</a>}>
        {event && <li className="queue-body"><div className="queue-job">
          <strong title={name(event.payload.building)}>{name(event.payload.building)}</strong>
          <span className="sr-only">{event.payload.operation === "demolish" ? `Démolition vers le niveau ${event.payload.level}`
            : `Niveau ${event.payload.level} en construction`}</span>
          <small><span>{event.payload.operation === "demolish" ? "▼ " : ""}Niv. {event.payload.level} · </span>
            <time className="countdown">{remaining(event.due_ms)}</time></small></div>
          <button className="quiet queue-dismiss" aria-label="Annuler" title="Annuler"
            onClick={() => send("cancel", {colony: colony.id, event: event.id})}>×</button></li>}
        {colony.queued.map(job => <li className="queue-body" key={job.id}>
          <div className="queue-job"><strong title={name(job.building)}>{name(job.building)}</strong>
            <small title="Délai avant démarrage">{job.operation === "demolish" ? "▼ " : ""}Niv. {job.level} · {job.start_ms === null
              ? "En attente" : remaining(job.start_ms)}</small></div>
          <div className="queue-actions">{job.warning && <span className="queue-warning" title={job.warning}
            role="img" aria-label={job.warning} />}
          <button className="quiet queue-dismiss" aria-label={`Retirer ${name(job.building)} niveau ${job.level}`} title="Retirer"
            onClick={() => send("cancelQueued", {colony: colony.id, event: job.id})}>×</button></div>
        </li>)}
  </QueuePanel>;
}

function Overview({snapshot, colony, art, sampled, send}: {
  snapshot: Snapshot; colony: Colony; art: Asset[]; sampled: number; send: Send;
}) {
  const now = useSimulatedTime(snapshot.universe, sampled,
    Boolean(snapshot.research.active || snapshot.research.queued.length || colony.construction || colony.queued.some(job => job.start_ms !== null)));
  return <>
    <section className="hero"><div className="planet" aria-hidden="true"><Picture art={art} id="aster" type="optimized" /></div>
      <div className="hero-copy"><p className="eyebrow">Vue orbitale · {snapshot.universe.name}</p>
        <h1>{colony.name}</h1><p className="coordinates">[{coords(colony)}]</p>
        <dl className="telemetry"><div><dt>Température</dt><dd>{colony.temperature} °C</dd></div>
          <div><dt>Diamètre</dt><dd>{number.format(colony.diameter)} km</dd></div>
          <div><dt>Parcelles</dt><dd>{colony.used_fields} / {colony.fields}</dd></div></dl></div></section>
    <section className="panel"><h2>Production et stockage</h2>
      <table><thead><tr><th>Ressource</th><th>Réserve</th><th>Capacité</th><th>Production / h</th></tr></thead>
        <tbody>{resources.map((resource, index) => <tr key={resource}><th scope="row">
          <span className="resource-label"><ResourceIcon resource={resource} />{resourceNames[resource]}</span>
        </th>
          <td><Amount value={colony.stocks[index]} /></td><td><Amount value={colony.capacity[index]} /></td>
          <td><SignedRate value={colony.resource_details[index].per_hour} /></td></tr>)}</tbody></table></section>
    <section className="panel inset"><h2>Multiplicateurs d’univers</h2>
      <Multipliers values={snapshot.universe.settings} />
      {snapshot.universe.rule_version === 1 && <p className="detail">Règles v1 · l’économie accélère uniquement la production.</p>}
      <p className="detail">Les coefficients de flotte et de carburant sont enregistrés pour les systèmes à venir.</p>
    </section>
    {(snapshot.research.active || snapshot.research.queued.length > 0) &&
      <ResearchQueue snapshot={snapshot} colony={colony} now={now} send={send} />}
    {colony.ship_orders.length > 0 && <section className="panel inset fleet-heading">
      <a href="#shipyard">Lots en fabrication · {colony.ship_orders.length}</a>
    </section>}
    <Queue colony={colony} now={now} send={send} showResourceLink />
  </>;
}

const researchGroups = {industry: "Sciences appliquées", navigation: "Propulsion et transit",
  logistics: "Exploration et coordination", defense: "Systèmes tactiques"};

function ResearchQueue({snapshot, colony, now, send, busy}: {
  snapshot: Snapshot; colony: Colony; now: number; send: Send; busy?: boolean;
}) {
  const {active, queued, total} = snapshot.research;
  const jobs = [...(active ? [{...active, warning: null}] : []), ...queued];
  return <QueuePanel title="File de recherche" count={jobs.length} limit={RESEARCH_LIMIT} total={total}
    listLabel="Recherches programmées">
    {jobs.map((job, index) => {
      const running = Boolean(active && index === 0);
      const name = colony.research_offers.find(item => item.id === job.technology)?.name ?? job.technology;
      const origin = snapshot.colonies.find(item => item.id === job.colony_id)?.name;
      const date = running ? job.due_ms : job.start_ms;
      const label = running ? "Annuler la recherche" : `Retirer ${name} niveau ${job.level}`;
      return <li className="queue-body" key={`${running ? "active" : "queued"}-${job.id}`}>
        <div className="queue-job"><strong title={name}>{name}</strong>
          <small title={`${running ? "Fin" : "Démarrage"} · ${origin}`}>Niv. {job.level} · {date === null ? "En attente" :
            <time className={running ? "countdown" : undefined}>{duration(date - now)}</time>}</small>
          {snapshot.colonies.length > 1 && <small>{origin}</small>}
        </div>
        <div className="queue-actions">{job.warning && <span className="queue-warning" title={job.warning}
          role="img" aria-label={job.warning} />}
          <button type="button" className="quiet queue-dismiss" disabled={busy} aria-label={label} title={label}
            onClick={() => send(running ? "cancelResearch" : "cancelQueuedResearch", {colony: job.colony_id, event: job.id})}>×</button>
        </div>
      </li>;
    })}
  </QueuePanel>;
}

function researchFunding(offer: ResearchOffer, colony: Colony) {
  if (offer.reason) return null;
  if (offer.cost.some((cost, index) => BigInt(cost) > BigInt(colony.stocks[index]))) return "Réserves insuffisantes pour démarrer.";
  return offer.funding_warning;
}

function ResearchView({snapshot, colony, art, sampled, send, busy}: {
  snapshot: Snapshot; colony: Colony; art: Asset[]; sampled: number; send: Send; busy: boolean;
}) {
  const [selected, select] = useState(colony.research_offers[0].id);
  const detail = useRef<HTMLElement>(null);
  const {active, levels, planned_levels, queued, history} = snapshot.research;
  const now = useSimulatedTime(snapshot.universe, sampled, Boolean(active || queued.length));
  const byId = new Map(colony.research_offers.map(item => [item.id, item]));
  const offer = byId.get(selected) ?? colony.research_offers[0];
  const required = Object.entries(offer.requires);
  const unlocks = colony.research_offers.filter(item => Object.hasOwn(item.requires, offer.id));
  const institute = colony.levels.institute ?? 0;
  const laboratoryName = colony.buildings.find(item => item.id === "institute")?.name;
  const atMax = offer.level > offer.maxLevel;
  const detailHint = offer.reason ?? researchFunding(offer, colony);
  const enqueue = (item: ResearchOffer) => Boolean(active || queued.length || researchFunding(item, colony));
  const add = (item: ResearchOffer) => send("research", {colony: colony.id, technology: item.id, level: item.level});
  return <div className="building-gallery research-gallery">
    <section id="research-detail" className="panel building-stage" aria-label="Fiche de recherche" ref={detail}>
      <div className="stage-header"><h1>Recherche</h1><a href="#facilities">{laboratoryName} · niv. {institute} ↗</a></div>
      <div className="building-detail">
        <div className="building-portrait"><Picture art={art} id={offer.id} type="optimized" /></div>
        <div className="building-info">
          <div className="building-title"><h2>{offer.name}</h2><span className="building-level">Niv. {levels[offer.id] ?? 0}</span></div>
          <p>{offer.description}</p>
          <ul className="research-requirements" aria-label="Prérequis">
            <li data-met={institute >= offer.instituteLevel}>{laboratoryName} niv. {offer.instituteLevel}</li>
            {required.map(([id, level]) => {
              const acquired = (levels[id] ?? 0) >= level;
              const planned = !acquired && (planned_levels[id] ?? 0) >= level;
              return <li key={id} data-met={acquired ? "true" : planned ? "planned" : "false"}>
                <button className="quiet" onClick={() => select(id)}>{byId.get(id)?.name} niv. {level}</button>
                {planned && <span> · Programmé</span>}
              </li>;
            })}
          </ul>
          {unlocks.length > 0 && <p className="building-note">{unlocks.map((item, index) => <span key={item.id}>
            {index ? " · " : ""}Niv. {item.requires[offer.id]} requis pour <button className="research-link" onClick={() => select(item.id)}>
              {item.name}</button></span>)}</p>}
          {offer.outlook && <p className="building-note">Débouché prévu · {offer.outlook}</p>}
          {!atMax && <>
            <div className="card-metrics">
              <span>Niv. {offer.level}</span><time aria-label="Durée estimée">{duration(offer.duration_ms)}</time>
              <span className="building-note">Coût ×{offer.costMultiplier.replace(".", ",")} par niveau
                {offer.lab_level > institute && ` · Niveaux cumulés des laboratoires ${offer.lab_level}`}</span>
            </div>
            {offer.power !== "0" ? <p><ResourceIcon resource="energy" /> Puissance nette requise · <Amount value={offer.power} /></p>
              : <Cost values={offer.cost} label="Coût de la recherche" />}
          </>}
          <div className="card-actions">
            {!atMax && <button disabled={busy || Boolean(offer.reason)}
              onClick={() => add(offer)}>
              {enqueue(offer) ? `Ajouter le niveau ${offer.level} à la file` : `Rechercher le niveau ${offer.level}`}</button>}
            {detailHint && <span className="building-note">{detailHint}</span>}
          </div>
        </div>
      </div>
    </section>
    <ResearchQueue snapshot={snapshot} colony={colony} now={now} send={send} busy={busy} />
    <div className="building-groups research-groups">
      {(Object.entries(researchGroups) as [ResearchOffer["group"], string][]).map(([group, label]) =>
        <section key={group} className="panel building-section" aria-label={label}><h2>{label}</h2>
          <div className="building-tiles">{colony.research_offers.filter(item => item.group === group).map(item => {
            const hint = item.reason ?? researchFunding(item, colony);
            const running = active?.technology === item.id ? active : null;
            const remaining = running ? Math.max(0, running.due_ms - now) : 0;
            const quickLabel = `${enqueue(item) ? "Mise en file rapide" : "Recherche rapide"} · ${item.name} vers le niveau ${item.level}`;
            return <div className="building-tile-wrap" key={item.id}><button type="button" className="building-tile" aria-pressed={item.id === selected}
              onClick={() => {
                select(item.id);
                if ((detail.current?.getBoundingClientRect().bottom ?? 0) <= 0) detail.current?.scrollIntoView();
              }} aria-label={item.name} aria-controls="research-detail"
              data-unavailable={hint ? "" : undefined}
              title={hint ?? undefined} aria-description={[item.role, hint].filter(Boolean).join(" · ")}>
              <Picture art={art} id={item.id} />
              <TileLabel name={item.name} role={item.role} />
              <span className="tile-level">{levels[item.id] ?? 0}</span>
            </button>
            {running && <div className="tile-construction">
              <span className="tile-target">↑ {running.level}</span>
              <time className="countdown">{remaining <= 59_000 ? `${Math.ceil(remaining / 1000)} s` : duration(remaining)}</time>
              <progress max={running.due_ms - running.start_ms}
                value={Math.max(0, Math.min(now, running.due_ms) - running.start_ms)} aria-label="Progression de la recherche" />
            </div>}
            <button type="button" className="tile-build" disabled={busy || Boolean(item.reason)} aria-label={quickLabel}
              aria-description={hint ?? undefined} title={[quickLabel, hint].filter(Boolean).join(" · ")} onClick={() => add(item)}>
              {enqueue(item) ? "+" : "↑"}
            </button></div>;
          })}</div>
        </section>)}
    </div>
    {history.length > 0 && <section className="panel"><h2>Historique des recherches</h2>
      <ul className="research-history">{history.map(job => <li key={job.id}>{byId.get(job.technology)?.name} · niv. {job.level}
        {" · "}{job.status === "completed" ? "Terminée" : "Annulée"}</li>)}</ul>
    </section>}
  </div>;
}

function ProductionControl({colony, building, saved, send}: {colony: number; building: Offer; saved: number; send: Send}) {
  const [percent, setPercent] = useState(saved);
  return <form className="utilization" onSubmit={event => {
    event.preventDefault();
    send("production", {colony, building: building.id, percent});
  }}>
    <label htmlFor={`rate-${building.id}`}>Rendement <output htmlFor={`rate-${building.id}`}>{percent} %</output></label>
    <input id={`rate-${building.id}`} type="range" min="0" max="100" step="1" value={percent}
      onChange={event => setPercent(event.currentTarget.valueAsNumber)} />
    <button className="quiet" disabled={saved === percent}>Appliquer</button>
  </form>;
}

function fundingHint(colony: Colony, building: Offer) {
  if (building.reason) return undefined;
  if (building.cost.some((cost, index) => BigInt(cost) > BigInt(colony.stocks[index]))) {
    return "Réserves insuffisantes pour démarrer.";
  }
  return building.funding_warning ? "Démarrage retardé selon les réserves prévues." : undefined;
}

function BuildButton({colony, building, send, busy, quick = false}: {
  colony: Colony; building: Offer; send: Send; busy: boolean; quick?: boolean;
}) {
  if (building.legacy) return null;
  const funding = fundingHint(colony, building);
  const enqueue = Boolean(colony.construction || colony.queued.length || funding);
  const action = enqueue ? "Ajouter à la file" : "Construire";
  const label = `${action} ${building.name} niveau ${building.next_level}`;
  const hint = building.reason ?? funding;
  const quickLabel = `${enqueue ? "Mise en file rapide" : "Construction rapide"} · ${building.name} vers le niveau ${building.next_level}`;
  return <button type="button" className={quick ? "tile-build" : undefined} disabled={busy || Boolean(building.reason)}
    aria-label={quick ? quickLabel : label} aria-description={hint}
    title={quick ? [label, hint].filter(Boolean).join(" · ") : hint}
    onClick={() => send("build", {colony: colony.id, building: building.id, level: building.next_level})}>
    {quick ? (enqueue ? "+" : "↑") : enqueue ? "Ajouter" : "Construire"}
  </button>;
}

function BuildingActions({colony, building, send, busy}: {colony: Colony; building: Offer; send: Send; busy: boolean}) {
  const demolition = building.demolition;
  const prerequisites = [
    ...Object.entries(building.requires).map(([id, minimum]) =>
      `${colony.buildings.find(item => item.id === id)?.name} niv. ${minimum}`),
    ...building.research_requirements.map(({name, level}) => `${name} niv. ${level}`),
  ];
  return <>
    <dl className="building-duration"><div><dt>Durée · niv. {building.next_level}</dt>
      <dd><time>{duration(building.duration_ms)}</time></dd></div></dl>
    <div className="card-metrics">
      <Cost values={building.cost} label="Coût de construction" />
      {building.effects.length > 0 && <ul className="gains" aria-label={building.effects.some(effect => effect.kind === "consumption")
        ? "Effets au prochain niveau" : "Gains au prochain niveau"}>
        {building.effects.map(({resource, amount, kind}) => {
          const label = `${resourceNames[resource]}${kind === "storage" ? " · stockage" : kind === "consumption" ? " · consommation" : ""}`;
          return <li className={kind === "consumption" ? "fuel-cost" : undefined} key={`${kind}-${resource}`} title={label}>
            <ResourceIcon resource={resource} /><span className="sr-only">{label} </span>
            <strong>{kind === "consumption" ? "−" : "+"}<Amount value={amount} /></strong>
            {(kind === "production" || kind === "consumption") && <small>/h</small>}</li>;
        })}
      </ul>}
      {building.extra_fields > 0 && <p className="building-note">+{building.extra_fields} parcelles au prochain niveau</p>}
      {building.power_required !== "0" &&
        <p className="building-note"><Amount value={building.power_required} /> d’énergie nette requise</p>}
    </div>
    <div className="card-actions">
      {building.energy_deficit && <span className="power-hint" title="Énergie après travaux">
        <span className="warning-icon" aria-hidden="true">!</span>
        <span className="sr-only">Énergie après travaux </span><strong>{energyShortfall(building.energy_deficit)}</strong>
      </span>}
      {!building.legacy && <div className="build-action" title={building.reason ?? undefined}>
        <BuildButton colony={colony} building={building} send={send} busy={busy} />
      </div>}
      {colony.levels[building.id] > 0 && demolition && <details className="demolition">
        <summary>Démolir un niveau</summary>
        <div className="demolition-body">
          <p>Vers le niveau {demolition.level} · {duration(demolition.duration_ms)}</p>
          <Cost values={demolition.cost} label="Coût de démolition" />
          <button className="quiet" disabled={Boolean(demolition.reason)}
            onClick={() => send("demolish", {colony: colony.id, building: building.id, level: demolition.level})}>
            Programmer la démolition
          </button>
          {demolition.reason && <p>{demolition.reason}</p>}
        </div>
      </details>}
    </div>
    {prerequisites.length > 0 && <p className="building-note">Requiert {prerequisites.join(", ")}</p>}
    {building.reason && <p className="building-note">{building.reason}</p>}
  </>;
}

function BuildingGallery({title, colony, art, groups, actions, quickAction, now, headerAction, footer, resourcesLayout = false}: {
  title: string; colony: Colony; art: Asset[]; groups: {label: string; items: Offer[]}[];
  actions: (building: Offer) => ReactNode; quickAction?: (building: Offer) => ReactNode;
  now: number; headerAction?: ReactNode; footer?: ReactNode; resourcesLayout?: boolean;
}) {
  const [selectedId, setSelectedId] = useState<string>();
  const tiles = useRef(new Map<string, HTMLButtonElement>());
  const heading = useRef<HTMLHeadingElement>(null);
  const selected = groups.flatMap(group => group.items).find(building => building.id === selectedId);
  const close = () => {
    setSelectedId(undefined);
    if (selected) tiles.current.get(selected.id)?.focus();
  };
  useEffect(() => {
    if (selectedId) heading.current?.focus();
  }, [selectedId]);
  return <div className={`building-gallery${resourcesLayout ? " resource-gallery" : ""}`} onKeyDown={event => {
    if (selected && event.key === "Escape") {
      event.preventDefault();
      close();
    }
  }}>
    <div className="building-stage panel" id="building-stage">
      <header className="stage-header"><h1>{title}</h1><span>{colony.name}</span>{headerAction}</header>
      {selected ? <article className="building-detail" key={selected.id} aria-labelledby="selected-building">
        <div className="building-portrait"><Picture art={art} id={selected.id} type="optimized" /></div>
        <div className="building-info">
          <div className="building-title">
            <h2 id="selected-building" tabIndex={-1} ref={heading}>{selected.name}</h2>
            <span className="building-level">Niv. {colony.levels[selected.id] ?? 0}</span>
            <button type="button" className="quiet stage-close" aria-label="Fermer la fiche" onClick={close}>×</button>
          </div>
          {actions(selected)}
          <p className="building-note">{selected.description}</p>
        </div>
      </article> : <div className="building-landscape">
        <Picture art={art} id="colony_panorama" type="optimized" />
      </div>}
      {footer && <div className="stage-footer">{footer}</div>}
    </div>
    <div className="building-groups">
      {groups.filter(group => group.items.length > 0).map(({label, items}) => <section
        className="building-section panel" aria-label={label} key={label}>
        <h2>{label}</h2>
        <div className="building-tiles">{items.map(building => {
          const level = colony.levels[building.id] ?? 0;
          const unavailable = quickAction ? building.reason ?? fundingHint(colony, building) : undefined;
          const job = colony.construction?.payload.building === building.id ? colony.construction : null;
          const remaining = job ? Math.max(0, job.due_ms - now) : 0;
          return <div className="building-tile-wrap" key={building.id}><button type="button" className="building-tile"
            title={unavailable ? `${building.name} · ${unavailable}` : building.name}
            data-unavailable={unavailable ? "" : undefined}
            aria-label={`${building.name} · niveau ${level}`} aria-description={[building.role, unavailable].filter(Boolean).join(" · ")}
            aria-pressed={selected?.id === building.id} aria-controls="building-stage"
            ref={element => {if (element) tiles.current.set(building.id, element); else tiles.current.delete(building.id);}}
            onClick={() => setSelectedId(building.id)}>
            <Picture art={art} id={building.id} />
            <TileLabel name={building.name} role={building.role} />
            <strong className="tile-level" aria-hidden="true">{level}</strong>
          </button>
            {job && <div className="tile-construction">
              <span className="tile-target">{job.payload.operation === "demolish" ? "↓" : "↑"} {job.payload.level}</span>
              <time className="countdown">{remaining <= 59_000 ? `${Math.ceil(remaining / 1000)} s` : duration(remaining)}</time>
              <progress max={Math.max(1, job.due_ms - job.start_ms)}
                value={Math.max(0, Math.min(now, job.due_ms) - job.start_ms)}
                aria-label={`${building.name} · ${job.payload.operation === "demolish" ? "démolition" : "construction"} vers le niveau ${job.payload.level}`} />
            </div>}
            {quickAction?.(building)}
          </div>;
        })}</div>
      </section>)}
    </div>
  </div>;
}

function ConstructionView({world, colony, art, sampled, send, facilities, busy}: {
  world: World; colony: Colony; art: Asset[]; sampled: number; send: Send; facilities: boolean; busy: boolean;
}) {
  const now = useSimulatedTime(world, sampled, Boolean(colony.construction || colony.queued.some(job => job.start_ms !== null)));
  const visible = colony.buildings.filter(building => (building.kind === "facility") === facilities
    && (!building.legacy || colony.levels[building.id] || colony.construction?.payload.building === building.id
      || colony.queued.some(job => job.building === building.id)));
  const categories = facilities ? [["facility", "Équipements"]] : [["production", "Mines"], ["storage", "Stockage"], ["energy", "Énergie"]];
  const groups = categories.map(([kind, label]) => ({label, items: visible.filter(building => building.kind === kind)}));
  return <><BuildingGallery title={facilities ? "Installations" : "Ressources"} colony={colony} art={art}
    groups={groups} now={now} resourcesLayout={!facilities}
    actions={building => <BuildingActions colony={colony} building={building} send={send} busy={busy} />}
    quickAction={building => <BuildButton colony={colony} building={building} send={send} busy={busy} quick />}
    headerAction={!facilities && <a href="#production">Régler la production ↗</a>} />
    <Queue colony={colony} now={now} send={send} />
  </>;
}

function PlanetPanel({colonies, active, art, choose}: {
  colonies: Colony[]; active: number; art: Asset[]; choose: (id: number) => void;
}) {
  return <aside className="planet-panel" aria-label="Planètes">
    <h2>Planètes</h2>
    {colonies.map(colony => <button key={colony.id} type="button" className="planet-slot" aria-pressed={colony.id === active}
      onClick={() => choose(colony.id)}>
      <span className="planet-orb"><Picture art={art} id="aster" /></span>
      <span><strong>{colony.name}</strong><small>[{coords(colony)}]</small></span>
    </button>)}
    {Array.from({length: Math.max(0, 4 - colonies.length)}, (_, index) =>
      <div key={index} className="planet-slot empty-slot"><span aria-hidden="true">+</span><small>Emplacement libre</small></div>)}
  </aside>;
}

type FlightPlan = {destination: Coordinates; mission: FleetMission; rival?: RivalColony};

function GalaxyView({world, colony, art, select, plot}: {
  world: World; colony: Colony; art: Asset[]; select: (id: number) => void; plot: (plan: FlightPlan) => void;
}) {
  const [address, setAddress] = useState({galaxy: colony.galaxy, system: colony.system});
  const [galaxyText, setGalaxyText] = useState(String(address.galaxy));
  const [systemText, setSystemText] = useState(String(address.system));
  const [result, setResult] = useState<GalaxySystem>();
  const [error, setError] = useState("");
  function go(galaxy: number, system: number) {
    setGalaxyText(String(galaxy));
    setSystemText(String(system));
    if (error || galaxy !== address.galaxy || system !== address.system) {
      setResult(undefined);
      setError("");
      setAddress({galaxy, system});
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    void api<GalaxySystem>(`/${world.id}/galaxy/${address.galaxy}/${address.system}`, undefined, controller.signal)
      .then(data => { if (!controller.signal.aborted) setResult(data); })
      .catch(problem => { if (!controller.signal.aborted) setError(problem.message); });
    return () => controller.abort();
  }, [world.id, address]);
  const step = (value: number, delta: number, limit: number) => (value + delta + limit - 1) % limit + 1;
  return <><h1>Galaxie</h1><section className="panel inset">
    <form className="galaxy-controls" onSubmit={event => {
      event.preventDefault();
      go(Number(galaxyText), Number(systemText));
    }}>
      <div className="galaxy-picker"><label htmlFor="galaxy-number">Galaxie</label>
        <button type="button" className="quiet" aria-label="Galaxie précédente"
          onClick={() => go(step(address.galaxy, -1, world.settings.galaxies), address.system)}>‹</button>
        <input id="galaxy-number" type="number" min="1" max={world.settings.galaxies} required
          value={galaxyText} onChange={event => setGalaxyText(event.target.value)} />
        <button type="button" className="quiet" aria-label="Galaxie suivante"
          onClick={() => go(step(address.galaxy, 1, world.settings.galaxies), address.system)}>›</button>
      </div>
      <div className="galaxy-picker"><label htmlFor="system-number">Système</label>
        <button type="button" className="quiet" aria-label="Système précédent"
          onClick={() => go(address.galaxy, step(address.system, -1, world.settings.systems))}>‹</button>
        <input id="system-number" type="number" min="1" max={world.settings.systems} required
          value={systemText} onChange={event => setSystemText(event.target.value)} />
        <button type="button" className="quiet" aria-label="Système suivant"
          onClick={() => go(address.galaxy, step(address.system, 1, world.settings.systems))}>›</button>
      </div>
      <button>Aller</button>
      <button type="button" className="quiet" onClick={() => go(colony.galaxy, colony.system)}>Ma planète</button>
    </form>
  </section>
  <section className="panel">
    <h2>Système [{address.galaxy} : {address.system}]</h2>
    {error ? <p className="inset" role="alert">{error}</p> : !result ? <p className="inset">Chargement…</p> :
      <table className="galaxy-table"><thead><tr><th aria-label="Position">Pos.</th><th>Planète</th><th>État</th><th>Navigation</th></tr></thead>
        <tbody>{Array.from({length: result.positions}, (_, index) => {
          const position = index + 1;
          const occupied = result.colonies.find(item => item.position === position);
          const rival = result.rivals.find(item => item.position === position);
          const destination = {...address, position};
          return <tr key={position}><th scope="row">{position}</th><td>
            {occupied ? <button className="galaxy-planet" onClick={() => select(occupied.id)}>
              <span className="planet-orb"><Picture art={art} id="aster" /></span>{occupied.name}</button> : rival ?
              <span className="galaxy-contact"><strong>{rival.name}</strong><small>{rival.faction}</small></span> : "—"}</td>
            <td>{occupied ? "Votre colonie" : rival ? "Colonie rivale" : "Position libre"}</td>
            <td><div className="galaxy-actions">
              {rival && <button type="button" className="quiet" aria-label={`Espionner la position ${position}`}
                onClick={() => plot({destination, mission: "spy", rival})}>Espionner</button>}
              {occupied?.id !== colony.id && <button className="quiet" type="button" aria-label={`Tracer une route vers la position ${position}`}
                onClick={() => plot({destination, mission: "survey", rival})}>Tracer une route</button>}
            </div></td></tr>;
        })}</tbody></table>}
  </section></>;
}

type FleetViewProps = {snapshot: Snapshot; colony: Colony; sampled: number; send: Send; busy: boolean};

function ShipyardView({snapshot, colony, art, sampled, send, busy}: FleetViewProps & {art: Asset[]}) {
  const [selected, select] = useState(colony.ship_offers[0].id);
  const [quantity, setQuantity] = useState(1);
  const {ship_offers: offers, ship_orders: orders} = colony;
  const ship = offers.find(item => item.id === selected)!;
  const yard = colony.levels.shipyard ?? 0;
  const now = useSimulatedTime(snapshot.universe, sampled, Boolean(orders.length));
  const validQuantity = Number.isInteger(quantity) && quantity > 0 && quantity <= fleetV1.batchLimit;
  const costs = ship.cost.map(value => String(BigInt(value) * BigInt(validQuantity ? quantity : 0)));
  const affordable = costs.every((value, index) => BigInt(value) <= BigInt(colony.stocks[index]));
  const end = (orders.at(-1)?.due_ms ?? now) + (ship.unit_ms ?? 0) * quantity;
  const block = ship.reason ?? (!affordable ? "Réserves insuffisantes pour ce lot." : null);
  return <div className="fleet-page">
    <header className="fleet-heading"><h1>Chantier spatial</h1>
      <a href="#facilities">{yard ? `Installations · Niveau ${yard}` : "Construire le chantier dans Installations ↗"}</a>
    </header>
    <section className="panel building-stage fleet-catalog">
      <div className="building-portrait"><Picture art={art} id={ship.id} type="optimized" /></div>
      <div className="inset">
        <h2>{ship.name}</h2><p>{ship.description}</p>
        {ship.kind === "mobile" ? <p>Soute <Amount value={String(ship.cargo)} /> · Vitesse {ship.speed} · Carburant {ship.fuel}</p>
          : <p><ResourceIcon resource="energy" /> +<Amount value={roundRate(ship.unit_power ?? "0")} /> d’énergie par satellite
            {" · "}<Amount value={colony.ships[ship.id] ?? "0"} /> en orbite</p>}
        <p>Chantier spatial niv. {ship.yard}{Object.entries(ship.requires).map(([id, level]) =>
          ` · ${colony.research_offers.find(item => item.id === id)?.name} niv. ${level}`)}</p>
        <form className="fleet-fields" onSubmit={event => {
          event.preventDefault();
          send("buildShips", {colony: colony.id, ship: ship.id, quantity});
        }}>
          <label>Quantité<input type="number" min={1} max={fleetV1.batchLimit} value={quantity || ""}
            required onChange={event => setQuantity(Number(event.target.value))} /></label>
          <div><Cost values={costs} label="Coût du lot" />
            {ship.unit_ms && validQuantity ? <small>Durée du lot {duration(ship.unit_ms * quantity)}</small> : null}</div>
          <button disabled={busy || Boolean(block) || !validQuantity || !Number.isSafeInteger(end)}>Fabriquer le lot</button>
        </form>
        {block && <p className="muted">{block}</p>}
      </div>
    </section>
    <div className="building-tiles" aria-label="Catalogue du chantier spatial">{offers.map(item => <button key={item.id} type="button"
      className="building-tile" aria-pressed={selected === item.id} data-unavailable={item.reason ? "" : undefined}
      title={item.reason ?? undefined} onClick={() => select(item.id)}>
      <Picture art={art} id={item.id} /><TileLabel name={item.name} role={item.role} />
    </button>)}</div>
    <section className="panel inset"><h2>File de fabrication</h2>
      {orders.length ? <ol className="fleet-list">{orders.map((order, index) => <li key={order.id}>
        <div><strong>{order.quantity} × {offers.find(item => item.id === order.ship)?.name}</strong>
          <small>{index ? "En attente" : "En fabrication"} · {duration(order.due_ms - now)} avant livraison</small></div>
        {!index && <progress aria-label="Progression du lot" max={order.duration_ms}
          value={Math.min(order.duration_ms, Math.max(0, now - order.start_ms))} />}
        <button type="button" className="quiet" disabled={busy} onClick={() => send("cancelShips", {colony: colony.id, event: order.id})}>
          Annuler le lot
        </button>
      </li>)}</ol> : <p>Aucun lot en fabrication.</p>}
    </section>
  </div>;
}

function FleetIntel({report, colony}: {report: SpyReport; colony: Colony}) {
  return <details className="fleet-intel">
    <summary>Détails du rapport</summary>
    <p>{report.target.name} · {report.target.faction}</p>
    <span>Réserves estimées</span>
    <Cost values={report.stocks} label="Réserves estimées" />
    {report.installations && <ul aria-label="Installations observées">
      {Object.entries(report.installations).map(([id, level]) => <li key={id}>
        {colony.buildings.find(building => building.id === id)?.name ?? id} · niv. {level}
      </li>)}
    </ul>}
  </details>;
}

function FleetView({snapshot, colony, sampled, send, busy, plan}: FleetViewProps & {plan?: FlightPlan}) {
  const {universe: world, fleet} = snapshot;
  const [mission, setMission] = useState<FleetMission>(plan?.mission ?? "survey");
  const [target, setTarget] = useState<Coordinates>(() => plan?.destination ?? {galaxy: colony.galaxy, system: colony.system,
    position: colony.position % world.settings.positions + 1});
  const [destinationId, setDestinationId] = useState(0);
  const [ships, setShips] = useState<Record<string, number>>((): Record<string, number> =>
    plan?.mission === "spy" && BigInt(colony.ships.scout ?? "0") > 0n ? {scout: 1} : {});
  const [cargo, setCargo] = useState(["0", "0", "0"]);
  const now = useSimulatedTime(world, sampled, Boolean(fleet.active.length || fleet.raids.length));
  const shipping = mission === "transport" || mission === "deploy";
  const otherColonies = snapshot.colonies.filter(site => site.id !== colony.id);
  const destinationColony = otherColonies.find(site => site.id === destinationId) ?? otherColonies[0];
  const destination = shipping ? destinationColony : target;
  const rival = !shipping && plan?.rival && coords(plan.destination) === coords(target) ? plan.rival : undefined;
  const validDestination = Boolean(destination && coords(destination) !== coords(colony)
    && destination.galaxy >= 1 && destination.galaxy <= world.settings.galaxies
    && destination.system >= 1 && destination.system <= world.settings.systems
    && destination.position >= 1 && destination.position <= world.settings.positions);
  const validShips = Object.entries(ships).every(([id, count]) => Number.isInteger(count) && count >= 0
    && count <= fleetV1.batchLimit && BigInt(count) <= BigInt(colony.ships[id] ?? "0"));
  const manifest = shipping ? cargo.map(value => value || "0") : ["0", "0", "0"];
  const validCargo = manifest.every(value => /^\d{1,30}$/.test(value));
  const freight = validCargo ? manifest.reduce((sum, value) => sum + BigInt(value), 0n) : 0n;
  const metrics = validShips && validDestination && destination
    ? flightMetrics(colony, destination, colony.ship_offers, ships, snapshot.research.levels, world.settings) : null;
  const fuel = metrics ? metrics.fuel * 2n : 0n;
  let blocked: string | null = null;
  if (!validDestination) blocked = "Choisissez une destination valide.";
  else if (!validShips) blocked = "Vérifiez les vaisseaux disponibles à quai.";
  else if (!metrics) blocked = "Sélectionnez des vaisseaux.";
  else if ((mission === "survey" || mission === "spy") && !ships.scout) blocked = "Ajoutez un éclaireur orbital.";
  else if (mission === "settle" && ships.settler !== 1) blocked = "Ajoutez exactement un vaisseau de colonisation.";
  else if (mission === "settle" && (rival || snapshot.colonies.some(site => coords(site) === coords(target)))) blocked = "Cette position est occupée.";
  else if (mission === "spy" && snapshot.colonies.some(site => coords(site) === coords(target))) blocked = "Choisissez une colonie rivale.";
  else if (!validCargo || freight > metrics.capacity) blocked = "Vérifiez les quantités et la capacité de soute.";
  else if (mission === "transport" && !freight) blocked = "Chargez du fret.";
  else if (manifest.some((value, index) => BigInt(value) + (index === 2 ? fuel : 0n) > BigInt(colony.stocks[index]))) {
    blocked = "Réserves insuffisantes pour le fret et le carburant.";
  } else if (metrics.leg * 2n > BigInt(MAX_MS - now)) blocked = "Le retour dépasse la plage de l’horloge.";
  else if (fleet.active.length >= fleet.limit) blocked = "Tous les créneaux de flotte sont occupés.";
  return <div className="fleet-page"><header className="fleet-heading"><h1>Flotte</h1>
    <a href="#shipyard">Ouvrir le chantier spatial ↗</a></header>
    <div className="fleet-columns"><section className="panel inset"><h2>Préparer un départ</h2>
      <form className="flight-form" onSubmit={async event => {
        event.preventDefault();
        if (blocked || !destination) return;
        const launched = await send("launchFleet", {colony: colony.id, mission,
          destination: {galaxy: destination.galaxy, system: destination.system, position: destination.position},
          ships: Object.fromEntries(Object.entries(ships).filter(([, count]) => count > 0)), cargo: manifest});
        if (launched) {
          setShips({});
          setCargo(["0", "0", "0"]);
        }
      }}>
        <label>Mission<select value={mission} onChange={event => setMission(event.target.value as FleetMission)}>
          {Object.entries(missionNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select></label>
        {shipping ? <label>Colonie de destination<select value={destinationColony?.id ?? ""} onChange={event => setDestinationId(Number(event.target.value))}>
          {!otherColonies.length && <option value="">Aucune autre colonie</option>}
          {otherColonies.map(site => <option key={site.id} value={site.id}>{site.name} [{coords(site)}]</option>)}
        </select></label> : <fieldset><legend>Destination</legend><div className="fleet-fields">
          {([["galaxy", "Galaxie", world.settings.galaxies], ["system", "Système", world.settings.systems],
            ["position", "Position", world.settings.positions]] as const).map(([key, label, max]) =>
            <label key={key}>{label}<input type="number" min={1} max={max} required value={target[key] || ""}
              onChange={event => setTarget({...target, [key]: Number(event.target.value)})} /></label>)}
        </div></fieldset>}
        {rival && <p className="detail">{rival.name} · {rival.faction}</p>}
        <fieldset><legend>Vaisseaux à quai · {colony.name}</legend><div className="fleet-fields">
          {colony.ship_offers.filter(ship => ship.kind === "mobile").map(ship => {
            const count = BigInt(colony.ships[ship.id] ?? "0");
            const max = count > BigInt(fleetV1.batchLimit) ? fleetV1.batchLimit : Number(count);
            return <label key={ship.id}>{ship.name}<small><Amount value={count} /> à quai</small>
              <input aria-label={ship.name} type="number" min={0} max={max} disabled={!max || busy} value={ships[ship.id] ?? 0}
                onChange={event => setShips({...ships, [ship.id]: Number(event.target.value)})} /></label>;
          })}
        </div></fieldset>
        {shipping && <fieldset><legend>Fret à charger</legend><div className="fleet-fields">
          {resources.map((resource, index) => <label key={resource}>{resourceNames[resource]}
            <input inputMode="numeric" pattern="[0-9]*" maxLength={30} disabled={busy} value={cargo[index]}
              onChange={event => setCargo(cargo.map((value, i) => i === index ? event.target.value : value))} /></label>)}
        </div></fieldset>}
        <p className="muted">{mission === "survey" ? "Embarquez au moins un éclaireur orbital."
          : mission === "spy" ? "Un éclaireur relève les réserves d’une colonie rivale."
          : mission === "settle" ? "Envoyez un vaisseau de colonisation vers une position libre."
          : mission === "deploy" ? "Les vaisseaux et le fret rejoignent la colonie de destination."
          : "Le fret est livré à l’arrivée. Les vaisseaux reviennent au départ."}</p>
        {metrics && <dl className="telemetry fleet-metrics">
          <div><dt>Distance</dt><dd>{qty(String(metrics.distance))}</dd></div>
          <div><dt>Trajet aller</dt><dd>{metrics.leg <= BigInt(MAX_MS) ? duration(Number(metrics.leg)) : "Hors plage"}</dd></div>
          <div><dt>Fret / soute</dt><dd><Amount value={freight} /> / <Amount value={metrics.capacity} /></dd></div>
          <div><dt>Volatils à réserver</dt><dd><Amount value={fuel} /></dd></div>
        </dl>}
        {blocked && <small className="muted">{blocked}</small>}
        <button disabled={busy || Boolean(blocked)}>Lancer la flotte</button>
      </form>
    </section>
    <section className="panel inset"><h2>Mouvements</h2>
      <p>{fleet.active.length} / {fleet.limit} créneaux occupés</p>
      {fleet.raids.length > 0 && <ul className="fleet-list" aria-label="Attaques en approche">{fleet.raids.map(raid => <li key={raid.id}>
        <div><strong className="hostile-text">Attaque orbitale · {raid.faction}</strong>
          <small>[{coords(raid.source)}] → {snapshot.colonies.find(site => site.id === raid.colony_id)?.name}
            {" · "}{duration(raid.due_ms - now)}</small></div>
      </li>)}</ul>}
      {fleet.active.length ? <ul className="fleet-list">{fleet.active.map(flight => <li key={flight.id}>
        <div><strong>{missionNames[flight.mission]} · [{coords(flight.destination)}]</strong>
          <small>{snapshot.colonies.find(site => site.id === flight.colony_id)?.name} · {flight.phase === "outbound" ? "Aller" : "Retour"}
            {" · "}{duration(flight.due_ms - now)}</small>
          <small>{Object.entries(flight.ships).map(([id, quantity]) =>
            `${quantity} × ${colony.ship_offers.find(ship => ship.id === id)?.name}`).join(" · ")}</small>
          {flight.cargo.some(value => value !== "0") && <Cost values={flight.cargo} label="Fret embarqué" />}
          {flight.result && <small>{flight.result}</small>}
          {flight.intel && <FleetIntel report={flight.intel} colony={colony} />}</div>
        {flight.phase === "outbound" && <button type="button" className="quiet" disabled={busy}
          onClick={() => send("recallFleet", {colony: flight.colony_id, event: flight.id})}>Rappeler</button>}
      </li>)}</ul> : <p>Aucun mouvement en cours.</p>}
      <h2>Dernières missions</h2>
      {fleet.history.length ? <ul className="fleet-list">{fleet.history.map(flight => <li key={flight.id}>
        <div><strong>{missionNames[flight.mission]} · [{coords(flight.destination)}]</strong><small>{flight.result}</small>
          {flight.intel && <FleetIntel report={flight.intel} colony={colony} />}</div>
      </li>)}</ul> : <p>Aucune mission terminée.</p>}
      {fleet.raid_history.length > 0 && <><h2>Dernières attaques orbitales</h2>
        <ul className="fleet-list">{fleet.raid_history.map(raid => <li key={raid.id}>
          <div><strong>{raid.faction} · {snapshot.colonies.find(site => site.id === raid.colony_id)?.name}</strong>
            <small><Amount value={raid.destroyed_satellites ?? "0"} /> satellite{raid.destroyed_satellites === "1" ? "" : "s"} perdu{raid.destroyed_satellites === "1" ? "" : "s"}</small></div>
        </li>)}</ul></>}
    </section></div>
  </div>;
}

function ProductionView({world, colony, art, send, sampled}: {world: World; colony: Colony; art: Asset[]; send: Send; sampled: number}) {
  const adjustable = colony.buildings.filter(building => building.can_set_output && colony.levels[building.id] > 0);
  const now = useSimulatedTime(world, sampled, Boolean(colony.construction));
  return <>
    <BuildingGallery title="Rendements" colony={colony} art={art} now={now}
      groups={[{label: "Bâtiments réglables", items: adjustable}]}
      actions={building => {
        const saved = colony.percentages[building.id] ?? 100;
        return <ProductionControl key={saved} colony={colony.id} building={building} saved={saved} send={send} />;
      }}
      footer={!adjustable.length && <p>Aucun bâtiment réglable. <a href="#industry">Ouvrir les ressources ↗</a></p>} />
    <section className="panel inset"><h2>Bilan énergétique</h2>
      <dl className="telemetry"><div><dt>Production</dt><dd>{qty(rationalFloor(colony.power.generated))}</dd></div>
        <div><dt>Consommation</dt><dd>{qty(rationalFloor(colony.power.demand))}</dd></div>
        <div><dt>Rendement disponible</dt><dd>{colony.power.efficiency} %</dd></div></dl></section>
  </>;
}

function Journal({colony}: {colony: Colony}) {
  return <><h1>Journal de la colonie</h1><section className="panel"><h2>Derniers chantiers</h2>
    {colony.history.length ? <ol className="history">{colony.history.map(event => <li key={event.id}>
      <strong>{event.payload.operation === "demolish" && "Démolition · "}
        {colony.buildings.find(item => item.id === event.payload.building)?.name} · niv. {event.payload.level}</strong>
      <span>{event.status === "completed" ? "Terminé" : "Annulé"} · T+{duration(event.resolved_ms)}</span>
    </li>)}</ol> : <p className="muted inset">Aucun chantier terminé ou annulé.</p>}</section></>;
}

function Setup({art, submit, showError, busy}: {art: Asset[]; submit: (data: Record<string, unknown>) => void;
  showError: (message: string) => void; busy: boolean}) {
  const [custom, setCustom] = useState(false);
  const [preset, setPreset] = useState<PresetId>("classic");
  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const settings: Record<string, unknown> = {admin: data.has("admin"), bot_count: Number(data.get("bot_count")),
      bot_difficulty: data.get("bot_difficulty"), bot_attacks: data.has("bot_attacks")};
    if (custom) {
      for (const key of [...serverFactorKeys, ...Object.keys(modifiers)]) settings[key] = String(data.get(key)).replace(",", ".");
      for (const [key] of dimensions) if (data.get(key) !== "") settings[key] = Number(data.get(key));
      settings.offline = data.has("offline");
      try { settings.overrides = JSON.parse(String(data.get("overrides") || "{}")); }
      catch { showError("Les surcharges doivent être un objet JSON valide."); return; }
    }
    submit({name: data.get("name"), seed: data.get("seed"), mode: data.get("mode"),
      ...(custom ? {} : {preset}), settings});
  }
  return <>
    <section className="hero setup-hero"><div className="planet" aria-hidden="true"><Picture art={art} id="aster" type="optimized" /></div>
      <div className="hero-copy"><p className="eyebrow">Commandement orbital</p><h1>Nouvel univers</h1>
        <p>Établissez une colonie et développez son industrie.</p></div></section>
    <form className="panel setup" onSubmit={create}>
      <h2>Configuration de la partie</h2><div className="form-grid">
        <label>Nom <input name="name" defaultValue="Frontière d’Aster" required maxLength={60} /></label>
        <label>Graine <input name="seed" defaultValue="aster-01" required maxLength={100} /></label>
        <label>Profil <select name="mode" onChange={event => setCustom(event.target.value === "custom")}>
          <option value="standard">Standard</option><option value="custom">Personnalisé</option></select></label>
        <label className="toggle"><input name="admin" type="checkbox" defaultChecked /> Activer la console</label>
      </div>
      <fieldset><legend>Rivaux contrôlés par l’IA</legend><div className="form-grid">
        <label>Nombre de rivaux<input name="bot_count" type="number" min={0} max={BOT_LIMIT} defaultValue={3} required /></label>
        <label>Difficulté des rivaux<select name="bot_difficulty" defaultValue="normal">
          {Object.entries(botDifficulties).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></label>
        <label className="toggle"><input name="bot_attacks" type="checkbox" defaultChecked /> Attaques rivales</label>
      </div></fieldset>
      {!custom && <fieldset><legend>Multiplicateurs d’univers</legend>
        <div className="form-grid"><label>Préréglage <select value={preset} onChange={event => setPreset(event.target.value as PresetId)}>
          {Object.entries(universePresets).map(([id, profile]) => <option value={id} key={id}>{profile.label}</option>)}
        </select></label></div>
        <Multipliers values={universePresets[preset].factors} />
      </fieldset>}
      <fieldset hidden={!custom} disabled={!custom}><legend>Multiplicateurs d’univers</legend><div className="form-grid">
        {serverFactorKeys.map(key =>
          <label key={key}>{serverFactors[key]} <input name={key} defaultValue="1" inputMode="decimal" required /></label>)}
      </div></fieldset>
      <fieldset hidden={!custom} disabled={!custom}><legend>Options locales</legend><div className="form-grid">
        {Object.entries(modifiers).map(([key, title]) =>
          <label key={key}>{title} <input name={key} defaultValue="1" inputMode="decimal" required /></label>)}
        {dimensions.map(([key, label, value, low, high]) =>
          <label key={key}>{label}<input name={key} type="number" min={low} max={high} defaultValue={value} /></label>)}
        <label className="toggle"><input name="offline" type="checkbox" defaultChecked /> Progression hors ligne</label>
        <label className="wide">Surcharges par bâtiment (facultatif, JSON)<textarea name="overrides"
          placeholder={'{"foundry":{"cost":"0.8","speed":"2","output":"1.5"}}'} /></label>
      </div></fieldset><button type="submit" disabled={busy}>Créer l’univers</button>
    </form>
  </>;
}

function Admin({snapshot, send}: {snapshot: Snapshot; send: Send}) {
  const world = snapshot.universe;
  function clock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    send("clock", {rate: Number(data.get("rate")), paused: data.has("paused")});
  }
  function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send("advance", {seconds: Number(new FormData(event.currentTarget).get("seconds"))});
  }
  return <><h1>Console locale</h1><section className="panel inset"><h2>Horloge de simulation</h2>
    <p>T+{duration(world.simulated_ms)} · {world.paused ? "En pause" : "En cours"}</p>
    <form className="form-grid" onSubmit={clock} key={`${world.rate}/${world.paused}`}>
      <label>Accélération temporaire <input type="number" name="rate" min="1" max="1000" required defaultValue={world.rate} /></label>
      <label className="toggle"><input name="paused" type="checkbox" defaultChecked={world.paused} /> Pause</label>
      <div><button>Appliquer</button></div></form>
    <form className="form-grid" onSubmit={advance}>
      <label>Avance simulée (secondes) <input name="seconds" type="number" min="1" max="31536000" defaultValue="3600" required /></label>
      <div><button>Avancer</button></div></form></section></>;
}

function App() {
  const [worlds, setWorlds] = useState<WorldSummary[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [snapshot, setSnapshot] = useState<{state: Snapshot; sampled: number}>();
  const [art, setArt] = useState<Asset[]>([]);
  const [hash, setHash] = useState(location.hash.slice(1));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [activeColony, setActiveColony] = useState<number>();
  const [plotted, setPlotted] = useState<{world: number; colony: number; plan: FlightPlan}>();
  const retryCommand = useRef<{key: string; id: string}>(undefined);
  const revision = useRef(0);
  const changing = useRef(false);
  const snapshotForWorld = snapshot?.state.universe.id === selected ? snapshot : undefined;
  const state = snapshotForWorld?.state;
  const sampled = snapshotForWorld?.sampled ?? 0;
  const colony = state?.colonies.find(item => item.id === activeColony) ?? state?.colonies[0];
  const valid = links.some(([page]) => page === hash) && (hash !== "admin" || state?.universe.settings.admin);
  const page = !state || hash === "setup" ? "setup" : valid ? hash : "overview";

  const store = useCallback((result: Snapshot) => setSnapshot({state: result, sampled: performance.now()}), []);
  const refresh = useCallback(async (id: number, signal?: AbortSignal) => {
    if (changing.current) return;
    const request = ++revision.current;
    try {
      const state = await api<Snapshot>(`/${id}`, undefined, signal);
      if (request === revision.current) store(state);
    } catch (problem) {
      if (!signal?.aborted && request === revision.current) setError(String((problem as Error).message));
    }
  }, [store]);

  useEffect(() => {
    const controller = new AbortController();
    const onHash = () => {setHash(location.hash.slice(1)); setError("");};
    window.addEventListener("hashchange", onHash);
    void fetch("/manifest.json", {signal: controller.signal}).then(response => response.json())
      .then(data => setArt(data.assets)).catch(() => undefined);
    void api<WorldSummary[]>("", undefined, controller.signal).then(result => {
      const saved = Number(localStorage.getItem("perigee-universe"));
      setWorlds(result);
      setSelected(result.some(world => world.id === saved) ? saved : result[0]?.id ?? 0);
    }).catch(problem => { if (!controller.signal.aborted) {setError(problem.message); setSelected(0);} });
    return () => {controller.abort(); window.removeEventListener("hashchange", onHash);};
  }, []);

  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    let reconnect: number | undefined;
    let socket: WebSocket;
    const sync = () => { if (!document.hidden) void refresh(selected, controller.signal); };
    const connect = () => {
      socket = new WebSocket(new URL("/api/events", location.origin.replace(/^http/, "ws")));
      socket.addEventListener("open", sync);
      socket.addEventListener("message", event => {
        const message = JSON.parse(event.data);
        if (message.type === "universe.changed" && message.universe === selected) sync();
      });
      socket.addEventListener("close", () => {
        if (!controller.signal.aborted) reconnect = window.setTimeout(connect, 2000);
      });
    };
    void refresh(selected, controller.signal);
    connect();
    document.addEventListener("visibilitychange", sync);
    const timer = window.setInterval(sync, 5000);
    return () => {
      ++revision.current;
      controller.abort();
      socket?.close();
      window.clearTimeout(reconnect);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [selected, refresh]);

  async function mutate(action: Action | "create", data: Record<string, unknown>) {
    if (changing.current) return false;
    changing.current = true;
    ++revision.current;
    setBusy(true);
    setError("");
    try {
      if (action === "create") {
        const {id} = await api<{id: number}>("", data);
        const [created, result] = await Promise.all([api<Snapshot>(`/${id}`), api<WorldSummary[]>("")]);
        store(created);
        setWorlds(result);
        setSelected(id);
        localStorage.setItem("perigee-universe", String(id));
        location.hash = "overview";
      } else {
        if (action === "buildShips" || action === "launchFleet") {
          const key = JSON.stringify([selected, action, data]);
          if (retryCommand.current?.key !== key) retryCommand.current = {key, id: crypto.randomUUID()};
          store(await api<Snapshot>(`/${selected}/${action}`, {...data, command: retryCommand.current.id}));
          retryCommand.current = undefined;
        } else store(await api<Snapshot>(`/${selected}/${action}`, data));
      }
      return true;
    } catch (problem) {
      setError((problem as Error).message);
      return false;
    }
    finally { changing.current = false; setBusy(false); }
  }
  const send: Send = (action, data) => selected ? mutate(action, data) : Promise.resolve(false);
  const loading = selected === null || (selected > 0 && !state && !error);

  const chooseColony = (id: number) => {
    setActiveColony(id);
    if (page === "galaxy" || page === "setup") location.hash = "overview";
  };
  return <div className={colony && page !== "setup" ? "shell with-planets" : "shell"}>
    <aside className="rail">
      <a className="brand" href="#overview"><span className="orbit" aria-hidden="true" />PÉRIGÉE</a>
      <label className="world-label" htmlFor="world">Univers</label>
      <select id="world" value={selected ?? 0} disabled={busy} onChange={event => {
        const id = Number(event.target.value);
        if (id === selected) return;
        ++revision.current;
        setSelected(id);
        setError("");
        localStorage.setItem("perigee-universe", String(id));
        location.hash = id ? "overview" : "setup";
      }}>
        {worlds.map(world => <option key={world.id} value={world.id}>{world.name}</option>)}
        <option value={0}>Nouvel univers</option>
      </select>
      <nav aria-label="Commandement">{links.filter(([item]) =>
        item !== "production" && (item !== "admin" || state?.universe.settings.admin))
        .map(([id, icon, label]) => id === "industry" ? <div className="nav-resource" key={id}>
          <a href="#industry" aria-current={page === id ? "page" : undefined}><span aria-hidden="true">{icon}</span> {label}</a>
          <a className="nav-child" href="#production" aria-current={page === "production" ? "page" : undefined}>Rendements</a>
        </div> : <a key={id} href={`#${id}`} aria-current={page === id ? "page" : undefined}>
          <span aria-hidden="true">{icon}</span> {label}</a>)}</nav>
      <div className="rail-footer"><span /> Simulation locale</div>
    </aside>
    <div className="deck">
      <Resources colony={colony} />
      {state && <OperationsBar page={page} movements={state.fleet.active.length} incoming={state.fleet.raids.length} />}
      <div id="notice" role="status">{error}</div>
      <main aria-busy={loading} className={["industry", "facilities", "production", "research"].includes(page) ? "development-view" : undefined}>
        {loading ? <p>Connexion au serveur local…</p> :
          page === "setup" || !state || !colony ? <Setup art={art} submit={data => void mutate("create", data)} showError={setError} busy={busy} /> :
          page === "overview" ? <Overview snapshot={state} colony={colony} art={art} sampled={sampled} send={send} /> :
          page === "journal" ? <Journal colony={colony} /> :
          page === "admin" ? <Admin snapshot={state} send={send} /> :
          page === "galaxy" ? <GalaxyView key={state.universe.id} world={state.universe} colony={colony} art={art} select={chooseColony}
            plot={plan => {setPlotted({world: state.universe.id, colony: colony.id, plan}); location.hash = "fleet";}} /> :
          page === "shipyard" ? <ShipyardView key={colony.id} snapshot={state} colony={colony} sampled={sampled} art={art} send={send} busy={busy} /> :
          page === "fleet" ? <FleetView key={colony.id} snapshot={state} colony={colony} sampled={sampled} send={send} busy={busy}
            plan={plotted?.world === state.universe.id && plotted.colony === colony.id ? plotted.plan : undefined} /> :
          page === "production" ? <ProductionView key={colony.id} world={state.universe} colony={colony} art={art} send={send} sampled={sampled} /> :
          page === "research" ? <ResearchView key={state.universe.id} snapshot={state} colony={colony}
            art={art} sampled={sampled} send={send} busy={busy} /> :
          <ConstructionView key={`${page}/${colony.id}`} world={state.universe} colony={colony} sampled={sampled} art={art} send={send}
            facilities={page === "facilities"} busy={busy} />}
      </main>
    </div>
    {state && colony && page !== "setup" &&
      <PlanetPanel colonies={state.colonies} active={colony.id} art={art} choose={chooseColony} />}
  </div>;
}

createRoot(document.getElementById("root")!).render(<App />);
