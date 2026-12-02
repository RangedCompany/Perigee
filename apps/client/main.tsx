import { createRoot } from "react-dom/client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Action, Asset, Colony, Offer, Snapshot, WorldSummary } from "../../packages/shared/index.js";
import "./style.css";

const number = new Intl.NumberFormat("fr-FR");
const qty = (value: string | bigint) => number.format(BigInt(value));
const coords = (colony: Colony) => `${colony.galaxy} : ${colony.system} : ${colony.position}`;
const names = ["Alliage", "Silice", "Volatils"];
const glyphs = ["◆", "◇", "◉"];
const groups = {production: "Extraction", energy: "Énergie", storage: "Logistique", facility: "Installations"};
const modifiers = {
  global_speed: "Vitesse générale", economy_speed: "Vitesse économique", construction_speed: "Construction",
  production_alloy: "Production d’alliage", production_silica: "Production de silice",
  production_volatiles: "Production de volatils", power_output: "Production d’énergie",
  power_demand: "Consommation d’énergie", building_cost: "Coût des bâtiments", storage: "Capacité de stockage",
};
const dimensions = [["galaxies", "Galaxies", 8, 1, 99], ["systems", "Systèmes par galaxie", 240, 1, 9999],
  ["positions", "Positions par système", 12, 1, 99], ["extra_fields", "Parcelles supplémentaires", 0, 0, 500],
  ["offline_limit_hours", "Plafond hors ligne (h)", "", 1, 8760]] as const;
const links = [
  ["overview", "◈", "Vue orbitale"], ["industry", "▥", "Industrie"], ["journal", "≋", "Journal"],
  ["admin", "⌁", "Console"], ["setup", "+", "Nouvel univers"],
] as const;
type Send = (action: Action, data: Record<string, unknown>) => void;

function rationalFloor(value: string) {
  const [numerator, denominator = "1"] = value.split("/");
  return BigInt(numerator) / BigInt(denominator);
}

function duration(ms: number | null) {
  if (ms === null) return "Hors plage";
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, "0")).join(":");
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

function Resources({colony}: {colony?: Colony}) {
  return <header className="resources" aria-label="Réserves de la colonie">
    {colony ? <>
      {colony.stocks.map((stock, index) => <div className="reserve" key={names[index]}>
        <span className={`resource-icon r${index}`} aria-hidden="true">{glyphs[index]}</span>
        <div><small>{names[index]}</small><strong>{qty(stock)}</strong></div>
        <span className="income" title="Production théorique par heure">+{qty(colony.hourly[index])}/h</span>
      </div>)}
      <div className="reserve"><span className="resource-icon power" aria-hidden="true">ϟ</span>
        <div><small>Énergie</small><strong>{qty(rationalFloor(colony.power.generated))}
          <small> / {qty(rationalFloor(colony.power.demand))}</small></strong></div>
        <span className="income">{colony.power.efficiency} %</span></div>
    </> : <div className="header-title">Commandement orbital</div>}
  </header>;
}

function Queue({snapshot, send, sampled}: {snapshot: Snapshot; send: Send; sampled: number}) {
  const [now, setNow] = useState(() => performance.now());
  const colony = snapshot.colonies[0];
  const event = colony.construction;
  const world = snapshot.universe;
  useEffect(() => {
    if (!event || world.paused) return;
    const timer = window.setInterval(() => setNow(performance.now()), 200);
    return () => window.clearInterval(timer);
  }, [event?.id, world.paused]);
  const elapsed = world.paused ? 0 : Math.max(0, now - sampled) * world.rate;
  const building = colony.buildings.find(item => item.id === event?.payload.building);
  return <section className="panel"><h2>Chantier</h2>{event ?
    <div className="queue-body"><div><strong>{building?.name}</strong><small>Niveau {event.payload.level} en construction</small></div>
      <time className="countdown">{duration(event.due_ms - world.simulated_ms - elapsed)}</time>
      <button className="quiet" onClick={() => send("cancel", {colony: colony.id, event: event.id})}>Annuler</button></div> :
    <div className="queue-body idle"><span>Créneau libre</span><a href="#industry">Ouvrir l’industrie ↗</a></div>}
  </section>;
}

function Overview({snapshot, art, sampled, send}: {snapshot: Snapshot; art: Asset[]; sampled: number; send: Send}) {
  const colony = snapshot.colonies[0];
  const fields = Object.values(colony.levels).reduce((total, level) => total + level, 0);
  return <>
    <section className="hero"><div className="planet" aria-hidden="true"><Picture art={art} id="aster" type="optimized" /></div>
      <div className="hero-copy"><p className="eyebrow">Vue orbitale · {snapshot.universe.name}</p>
        <h1>{colony.name}</h1><p className="coordinates">[{coords(colony)}]</p>
        <dl className="telemetry"><div><dt>Température</dt><dd>{colony.temperature} °C</dd></div>
          <div><dt>Diamètre</dt><dd>{number.format(colony.diameter)} km</dd></div>
          <div><dt>Parcelles</dt><dd>{fields} / {colony.fields}</dd></div></dl></div></section>
    <Queue snapshot={snapshot} sampled={sampled} send={send} />
    <section className="panel"><h2>Production et stockage</h2>
      <table><thead><tr><th>Ressource</th><th>Réserve</th><th>Capacité</th><th>Production / h</th></tr></thead>
        <tbody>{names.map((name, index) => <tr key={name}><th scope="row">{name}</th>
          <td>{qty(colony.stocks[index])}</td><td>{qty(colony.capacity[index])}</td>
          <td>+{qty(colony.hourly[index])}</td></tr>)}</tbody></table></section>
  </>;
}

function BuildingCard({colony, building, art, send}: {colony: Colony; building: Offer; art: Asset[]; send: Send}) {
  const level = colony.levels[building.id] ?? 0;
  const setProduction = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    send("production", {colony: colony.id, building: building.id,
      percent: Number(new FormData(event.currentTarget).get("percent"))});
  };
  return <article className={`card ${building.kind}`}>
    <div className="card-art" aria-hidden="true"><Picture art={art} id={building.id} /><span>{groups[building.kind]}</span></div>
    <div className="card-body"><div className="card-title"><h2>{building.name}</h2><span>Niv. {level}</span></div>
      <p>{building.description}</p>
      <dl className="costs">{names.map((name, index) => <div key={name}><dt>{name}</dt><dd>{qty(building.cost[index])}</dd></div>)}</dl>
      <p className="detail">{duration(building.duration_ms)} · Niveau {building.next_level}</p>
      {Object.keys(building.requires).length > 0 && <p className="detail">Requiert {Object.entries(building.requires)
        .map(([id, minimum]) => `${colony.buildings.find(item => item.id === id)?.name} niv. ${minimum}`).join(", ")}</p>}
      <details><summary>Effet sur la production</summary><ul>{names.map((name, index) => {
        const difference = BigInt(building.hourly_after[index]) - BigInt(colony.hourly[index]);
        return <li key={name}>{name} <strong>{qty(colony.hourly[index])} → {qty(building.hourly_after[index])} / h</strong>
          {" "}({difference >= 0n ? "+" : ""}{qty(difference)})</li>;
      })}</ul></details>
      {building.can_set_output && level > 0 && <form className="utilization" onSubmit={setProduction}>
        <label>Rendement <input name="percent" type="number" min="0" max="100" required
          key={colony.percentages[building.id] ?? 100} defaultValue={colony.percentages[building.id] ?? 100} /> %</label>
        <button className="quiet">Appliquer</button></form>}
      <button disabled={Boolean(building.reason)} aria-label={`Construire ${building.name} niveau ${building.next_level}`}
        onClick={() => send("build", {colony: colony.id, building: building.id, level: building.next_level})}>Construire</button>
      {building.reason && <p className="detail">{building.reason}</p>}
    </div></article>;
}

function Journal({colony}: {colony: Colony}) {
  return <><h1>Journal de la colonie</h1><section className="panel"><h2>Derniers chantiers</h2>
    {colony.history.length ? <ol className="history">{colony.history.map(event => <li key={event.id}>
      <strong>{colony.buildings.find(item => item.id === event.payload.building)?.name} · niv. {event.payload.level}</strong>
      <span>{event.status === "completed" ? "Terminé" : "Annulé"} · T+{duration(event.resolved_ms)}</span>
    </li>)}</ol> : <p className="muted inset">Aucun chantier terminé ou annulé.</p>}</section></>;
}

function Setup({art, submit, showError, busy}: {art: Asset[]; submit: (data: Record<string, unknown>) => void;
  showError: (message: string) => void; busy: boolean}) {
  const [custom, setCustom] = useState(false);
  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const settings: Record<string, unknown> = {admin: data.has("admin")};
    if (custom) {
      for (const key of Object.keys(modifiers)) settings[key] = String(data.get(key)).replace(",", ".");
      for (const [key] of dimensions) if (data.get(key) !== "") settings[key] = Number(data.get(key));
      settings.offline = data.has("offline");
      try { settings.overrides = JSON.parse(String(data.get("overrides") || "{}")); }
      catch { showError("Les surcharges doivent être un objet JSON valide."); return; }
    }
    submit({name: data.get("name"), seed: data.get("seed"), mode: data.get("mode"), settings});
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
      <fieldset hidden={!custom} disabled={!custom}><legend>Coefficients et dimensions</legend><div className="form-grid">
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
  const revision = useRef(0);
  const changing = useRef(false);
  const snapshotForWorld = snapshot?.state.universe.id === selected ? snapshot : undefined;
  const state = snapshotForWorld?.state;
  const sampled = snapshotForWorld?.sampled ?? 0;
  const colony = state?.colonies[0];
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
    if (changing.current) return;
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
        store(await api<Snapshot>(`/${selected}/${action}`, data));
      }
    } catch (problem) { setError((problem as Error).message); }
    finally { changing.current = false; setBusy(false); }
  }
  const send: Send = (action, data) => {if (selected) void mutate(action, data);};
  const loading = selected === null || (selected > 0 && !state && !error);

  return <div className="shell">
    <aside className="rail">
      <a className="brand" href="#overview"><span className="orbit" aria-hidden="true" />PÉRIGÉE</a>
      <label className="world-label" htmlFor="world">Univers</label>
      <select id="world" value={selected ?? 0} disabled={busy} onChange={event => {
        const id = Number(event.target.value);
        ++revision.current;
        setSelected(id);
        setError("");
        localStorage.setItem("perigee-universe", String(id));
        location.hash = id ? "overview" : "setup";
      }}>
        {worlds.map(world => <option key={world.id} value={world.id}>{world.name}</option>)}
        <option value={0}>Nouvel univers</option>
      </select>
      <nav aria-label="Commandement">{links.filter(([page]) => page !== "admin" || state?.universe.settings.admin)
        .map(([id, icon, label]) => <a key={id} href={`#${id}`} aria-current={page === id ? "page" : undefined}>
          <span aria-hidden="true">{icon}</span> {label}</a>)}</nav>
      {colony && <div className="rail-colony"><small>Colonie active</small><strong>{colony.name}</strong><span>[{coords(colony)}]</span></div>}
      <div className="rail-footer"><span /> Simulation locale</div>
    </aside>
    <div className="deck"><Resources colony={colony} /><div id="notice" role="status">{error}</div>
      <main aria-busy={loading}>
        {loading ? <p>Connexion au serveur local…</p> :
          page === "setup" || !state || !colony ? <Setup art={art} submit={data => void mutate("create", data)} showError={setError} busy={busy} /> :
          page === "overview" ? <Overview snapshot={state} art={art} sampled={sampled} send={send} /> :
          page === "journal" ? <Journal colony={colony} /> :
          page === "admin" ? <Admin snapshot={state} send={send} /> :
          <><h1>Industrie</h1><Queue snapshot={state} sampled={sampled} send={send} />
            <div className="building-grid">{colony.buildings.map(building => <BuildingCard
              key={`${colony.id}/${building.id}`} colony={colony} building={building} art={art} send={send} />)}</div></>}
      </main>
    </div>
  </div>;
}

createRoot(document.getElementById("root")!).render(<App />);
