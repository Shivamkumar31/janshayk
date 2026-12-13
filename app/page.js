"use client";
import { useState, useEffect, useRef } from "react";
import {
  Sprout,
  ArrowUpRight,
  Mic,
  ArrowUp,
  Volume2,
  ShieldCheck,
  Wheat,
  HandHeart,
  ClipboardList,
  MapPin,
  Languages,
  MessagesSquare,
  Inbox,
  Workflow,
  Trash2,
  Undo2,
} from "lucide-react";

const topics = ["pension", "ration", "farm"];
const icons = [HandHeart, Wheat, Sprout];
const prompts = [
  [
    "Can I apply for an old-age pension?",
    "My ration dealer denied grain. How can I complain?",
    "How can I check my PM-KISAN payment?",
  ],
  [
    "वृद्धावस्था पेंशन के लिए आवेदन कैसे करूँ?",
    "राशन नहीं मिला, शिकायत कैसे करूँ?",
    "पीएम किसान की किस्त की स्थिति कैसे देखें?",
  ],
];
const random = (n) =>
  Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
function owner() {
  if (!localStorage.jsOwner) localStorage.jsOwner = random(32);
  return localStorage.jsOwner;
}
const drafts = () => JSON.parse(localStorage.jsQueue || "[]");
async function api(data) {
  const r = await fetch("/api/agent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const body = await r.json();
  if (!r.ok)
    throw Error(
      typeof body.detail === "string"
        ? body.detail
        : "Check your input and retry.",
    );
  return body;
}
export default function Home() {
  const [hi, H] = useState(false),
    [tab, T] = useState(0),
    [q, Q] = useState(""),
    [history, M] = useState([]);
  const [busy, B] = useState(false),
    [err, E] = useState(""),
    [rows, R] = useState([]),
    [key, K] = useState(""),
    [age, A] = useState("");
  const [consent, C] = useState(false),
    [model, L] = useState(false),
    [allow, U] = useState(false),
    [pending, P] = useState([]);
  const [listening, S] = useState(false),
    [online, O] = useState(true),
    [connected, G] = useState(false);
  const last = history.at(-1),
    end = useRef(null),
    syncing = useRef(false);
  const l = (en, hn) => (hi ? hn : en);
  const labels = hi
    ? ["वृद्धावस्था पेंशन", "राशन सहायता", "किसान सहायता"]
    : ["Old-age pension", "Ration support", "Farmer support"];
  const actions = hi
    ? ["पूछें", "मेरे अनुरोध", "अधिकारी"]
    : ["Ask JanSahayak", "My requests", "Officer"];
  const statusName = (s) =>
    hi
      ? { Pending: "लंबित", "In review": "समीक्षा जारी", Resolved: "हल हुआ" }[s] ||
        s
      : s;
  function queue(arr) {
    localStorage.jsQueue = JSON.stringify(arr);
    P(arr);
  }
  async function sync() {
    if (syncing.current) return;
    syncing.current = true;
    try {
      P(drafts());
      for (const item of drafts()) {
        if (!navigator.onLine) break;
        await api({ ...item, op: "create", owner: owner(), consent: true });
        queue(drafts().filter((x) => x.id !== item.id));
      }
    } catch {
      E("Saved on this device. Retry sync when the service returns.");
    } finally {
      syncing.current = false;
    }
  }
  async function refresh(officer = false) {
    try {
      E("");
      if (!officer) await sync();
      const res = await api(
        officer ? { op: "officer", key } : { op: "list", owner: owner() },
      );
      R(res.cases);
      G(officer);
    } catch (e) {
      E(e.message);
    }
  }
  useEffect(() => {
    const up = () => {
        O(true);
        sync();
      },
      down = () => O(false);
    O(navigator.onLine);
    sync();
    api({ op: "config" })
      .then((x) => L(x.model))
      .catch(() => {});
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  useEffect(() => {
    if (history.length && tab === 0)
      end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [history, tab]);
  function change(i) {
    T(i);
    E("");
    R([]);
    G(false);
    if (i !== 2) K("");
    if (i === 1) refresh();
  }
  async function ask(text, sampleAge = null) {
    if (!text.trim() || busy) return;
    B(true);
    E("");
    try {
      const data = await api({
        op: "ask",
        q: text,
        previous: last?.topic || "",
        age: sampleAge,
        lang: hi ? "hi" : "en",
        allow_model: allow,
      });
      M((old) => [
        ...old,
        {
          ...data,
          question:
            sampleAge === null
              ? text
              : l("Sample age: ", "उदाहरण आयु: ") + sampleAge,
        },
      ]);
      Q("");
      A("");
      C(false);
    } catch (e) {
      E(e.message);
    } finally {
      B(false);
    }
  }
  async function save() {
    if (!consent || busy) return;
    B(true);
    try {
      owner();
      queue([
        ...drafts(),
        {
          id: random(16),
          topic: last.topic,
          created: Math.floor(Date.now() / 1000),
        },
      ]);
      C(false);
      M([]);
      change(1);
    } catch {
      E("Enable local storage to save requests.");
    } finally {
      B(false);
    }
  }
  function speak() {
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Rec)
      return E(
        l(
          "Voice input is unavailable. Type your question.",
          "कृपया अपना प्रश्न लिखें।",
        ),
      );
    const rec = new Rec();
    rec.lang = hi ? "hi-IN" : "en-IN";
    rec.onresult = (e) => Q(e.results[0][0].transcript);
    rec.onerror = () => E("Microphone unavailable. Try typing.");
    rec.onend = () => S(false);
    S(true);
    rec.start();
  }
  async function edit(row, status) {
    try {
      E("");
      const res = await api(
        status
          ? { op: "update", id: row.id, key, status }
          : { op: "delete", id: row.id, owner: owner() },
      );
      R(res.cases);
    } catch (e) {
      E(e.message);
    }
  }
  return (
    <>
      <header>
        <div className="bar">
          <button className="brand" onClick={() => change(0)}>
            <i>
              <Sprout />
            </i>
            JanSahayak
          </button>
          <nav>
            {actions.map((v, i) => {
              const Icon = [MessagesSquare, ClipboardList, ShieldCheck][i];
              return (
                <button
                  key={i}
                  className={tab === i ? "active" : ""}
                  onClick={() => change(i)}
                >
                  <Icon size={17} />
                  {v}
                </button>
              );
            })}
          </nav>
          <button
            className="lang"
            onClick={() => {
              H(!hi);
              E("");
              C(false);
            }}
          >
            <Languages size={18} />
            {hi ? "English" : "हिन्दी"}
          </button>
        </div>
      </header>
      <main>
        <div className="meta">
          <span>
            <MapPin size={15} /> {l("Bihar pilot", "बिहार पायलट")}
          </span>
          <span>
            {online
              ? l(
                  "Prototype • No government submissions",
                  "डेमो • सरकारी आवेदन नहीं",
                )
              : l("Offline • Drafts only", "ऑफ़लाइन • केवल ड्राफ्ट")}
          </span>
        </div>
        {tab === 0 ? (
          <>
            {!history.length ? (
              <>
                <section className="hero">
                  <div>
                    <small>{l("CITIZEN ASSISTANCE", "नागरिक सहायता")}</small>
                    <h1>
                      {l(
                        "How can we help you today?",
                        "आज हम आपकी क्या मदद करें?",
                      )}
                    </h1>
                    <p>
                      {l(
                        "Ask in English or Hindi for guidance on benefits, applications and complaints.",
                        "योजनाओं, आवेदन और शिकायतों के लिए हिन्दी या अंग्रेज़ी में पूछें।",
                      )}
                    </p>
                  </div>
                  <div
                    className="photo"
                    role="img"
                    aria-label="Farmers looking at a phone"
                  />
                </section>
              </>
            ) : (
              <div className="top">
                <h2>{actions[0]}</h2>
                <button
                  onClick={() => {
                    M([]);
                    C(false);
                    Q("");
                    E("");
                  }}
                  disabled={busy}
                >
                  <Undo2 size={17} />
                  {l("New chat", "नई बातचीत")}
                </button>
              </div>
            )}
            {history.map((m, i) => (
              <article key={i}>
                <div className="query">{m.question}</div>
                <div className="reply">
                  <b>
                    <Sprout size={20} /> JanSahayak
                  </b>
                  <p>{m.message}</p>
                  {m.refs.map((ref) => (
                    <a
                      key={ref.url}
                      target="_blank"
                      rel="noreferrer"
                      href={ref.url}
                    >
                      {ref.name}
                      <ArrowUpRight size={15} />
                    </a>
                  ))}
                  {!!m.refs.length && (
                    <small>
                      {l("Source notes reviewed ", "स्रोत समीक्षा ")}
                      {m.reviewed}
                    </small>
                  )}
                  <div className="tools">
                    <details>
                      <summary>
                        <Workflow size={16} /> {l("Agent steps", "एजेंट के चरण")}
                      </summary>
                      {m.trace.map((s, j) => (
                        <div key={j}>
                          {j + 1}. {s}
                        </div>
                      ))}
                    </details>
                    <button
                      onClick={() => {
                        if (!window.speechSynthesis)
                          return E("Audio unavailable");
                        const u = new SpeechSynthesisUtterance(m.message);
                        u.lang = /[ऀ-ॿ]/.test(m.message) ? "hi-IN" : "en-IN";
                        speechSynthesis.cancel();
                        speechSynthesis.speak(u);
                      }}
                    >
                      <Volume2 size={17} />
                      {l("Listen", "सुनें")}
                    </button>
                  </div>
                  {i === history.length - 1 && m.action !== "none" && (
                    <>
                      {m.action === "age" && (
                        <form
                          className="age"
                          onSubmit={(e) => {
                            e.preventDefault();
                            ask("pension eligibility", Number(age));
                          }}
                        >
                          <input
                            type="number"
                            required
                            min="0"
                            max="120"
                            value={age}
                            onChange={(e) => A(e.target.value)}
                            placeholder={l("Sample age", "उदाहरण आयु")}
                          />
                          <button disabled={busy}>
                            {l("Check age only", "आयु जाँचें")}
                          </button>
                        </form>
                      )}
                      <div className="review">
                        <label>
                          <input
                            type="checkbox"
                            checked={consent}
                            onChange={(e) => C(e.target.checked)}
                          />
                          {l(
                            "Save the topic, timestamps and a browser ID for demo review. Delete it in My requests.",
                            "डेमो समीक्षा के लिए विषय, समय और ब्राउज़र आईडी सहेजें। मेरे अनुरोध से हटाएँ।",
                          )}
                        </label>
                        <button
                          className="green"
                          disabled={!consent || busy}
                          onClick={save}
                        >
                          {l("Request human review", "मानव समीक्षा माँगें")}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </article>
            ))}
            <div ref={end} />
            <form
              className="composer"
              onSubmit={(e) => {
                e.preventDefault();
                ask(q);
              }}
            >
              <input
                maxLength="400"
                value={q}
                onChange={(e) => Q(e.target.value)}
                placeholder={
                  listening
                    ? l("Listening…", "सुन रहे हैं…")
                    : l("Type a question about a scheme…", "योजना के बारे में पूछें…")
                }
              />
              <button
                title="Voice input"
                type="button"
                onClick={speak}
                disabled={listening}
              >
                <Mic size={21} />
              </button>
              <button
                title="Send"
                className="green"
                disabled={busy || !q.trim()}
              >
                {busy ? "…" : <ArrowUp />}
              </button>
            </form>
            <div className="hint">
              {l(
                "Use sample details only. Never share IDs or OTPs. Voice may use your browser’s online service.",
                "केवल उदाहरण दें। आईडी या ओटीपी न लिखें। आवाज़ के लिए ब्राउज़र ऑनलाइन सेवा का उपयोग कर सकता है।",
              )}
            </div>
            {model && (
              <label>
                <input
                  type="checkbox"
                  checked={allow}
                  onChange={(e) => U(e.target.checked)}
                />{" "}
                {l(
                  "Allow the configured AI provider to process my sample questions for routing.",
                  "रूटिंग के लिए एआई सेवा को उदाहरण प्रश्न भेजें।",
                )}
              </label>
            )}
            {!history.length && (
              <>
                <h3>{l("Try a question", "एक सवाल चुनें")}</h3>
                <div className="grid">
                  {labels.map((label, i) => {
                    const Icon = icons[i];
                    return (
                      <button
                        key={i}
                        disabled={busy}
                        onClick={() => ask(prompts[+hi][i])}
                      >
                        <i>
                          <Icon />
                        </i>
                        <b>{label}</b>
                        <span>{prompts[+hi][i]}</span>
                        <ArrowUpRight size={19} />
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <h1>
              {tab === 1
                ? actions[1]
                : l("Officer review desk", "अधिकारी समीक्षा")}
            </h1>
            <p>
              {l(
                "These are local demo cases. They do not change any government record.",
                "ये केवल डेमो अनुरोध हैं। इनसे कोई सरकारी रिकॉर्ड नहीं बदलता।",
              )}
            </p>
            {tab === 2 && !connected ? (
              <form
                className="age"
                onSubmit={(e) => {
                  e.preventDefault();
                  refresh(true);
                }}
              >
                <input
                  type="password"
                  placeholder="Officer key"
                  value={key}
                  onChange={(e) => K(e.target.value)}
                />
                <button className="green">Sign in</button>
              </form>
            ) : (
              <>
                <button className="green" onClick={() => refresh(tab === 2)}>
                  {l("Refresh", "रीफ़्रेश")}
                </button>
                {tab === 1 &&
                  pending.map((r) => (
                    <div className="row" key={r.id}>
                      {labels[topics.indexOf(r.topic)]} •{" "}
                      {l("Pending sync on this device", "सिंक बाकी है")}
                      <button
                        onClick={() =>
                          queue(drafts().filter((x) => x.id !== r.id))
                        }
                      >
                        {l("Discard", "हटाएँ")}
                      </button>
                    </div>
                  ))}
                {!rows.length && !(tab === 1 && pending.length) && (
                  <center>
                    <Inbox size={36} />
                    <p>{l("No requests yet", "अभी कोई अनुरोध नहीं")}</p>
                  </center>
                )}
                {rows.map((r) => (
                  <div key={r.id} className="row">
                    <div>
                      <b>{labels[topics.indexOf(r.topic)]}</b>
                      <small>
                        JS-{r.id.slice(0, 8)} •{" "}
                        {new Date(r.updated * 1000).toLocaleString()}
                      </small>
                    </div>
                    <strong>{statusName(r.status)}</strong>
                    {tab === 1 ? (
                      <button
                        onClick={() => {
                          if (
                            confirm(
                              l(
                                "Withdraw consent and delete this case?",
                                "सहमति वापस लेकर अनुरोध हटाएँ?",
                              ),
                            )
                          )
                            edit(r);
                        }}
                      >
                        <Trash2 size={17} />
                        {l("Delete", "हटाएँ")}
                      </button>
                    ) : (
                      r.status !== "Resolved" && (
                        <button
                          onClick={() =>
                            edit(
                              r,
                              r.status === "Pending" ? "In review" : "Resolved",
                            )
                          }
                        >
                          {r.status === "Pending" ? "Start review" : "Resolve"}
                        </button>
                      )
                    )}
                  </div>
                ))}
              </>
            )}
          </>
        )}
        {err && <p role="alert">{err}</p>}
        <footer>
          JanSahayak &nbsp; / &nbsp; IIIT Kottayam <span>Code Relay 5.0</span>
        </footer>
      </main>
    </>
  );
}
