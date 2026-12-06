"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ARCHETYPES, type ArchetypeKey } from "@/server/catalog/archetypes";

export function CharacterCreator() {
  const router = useRouter();
  const [archetype, setArchetype] = useState<ArchetypeKey>("mechanic");
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [skinTone, setSkinTone] = useState("deep");
  const [hairstyle, setHairstyle] = useState("fade");
  const [facialHair, setFacialHair] = useState("clean");
  const [outfit, setOutfit] = useState("black-tee");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const selected = ARCHETYPES.find((entry) => entry.key === archetype)!;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const response = await fetch("/api/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, nickname, archetype, skinTone, hairstyle, facialHair, outfit }),
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.reason ?? "Character creation failed.");
      setSubmitting(false);
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <main className="creator">
      <header className="creator-header">
        <div className="brand-mark" aria-hidden="true">SCK</div>
        <div>
          <p className="eyebrow">South Cannon Kings</p>
          <h1>Build your name</h1>
        </div>
      </header>

      <form className="creator-grid" onSubmit={submit}>
        <section className="creator-panel archetype-panel" aria-labelledby="archetype-heading">
          <div className="panel-heading">
            <span className="step-number">01</span>
            <h2 id="archetype-heading">Choose your start</h2>
          </div>
          <div className="archetype-list">
            {ARCHETYPES.map((entry) => (
              <button
                className={entry.key === archetype ? "archetype-card active" : "archetype-card"}
                type="button"
                key={entry.key}
                onClick={() => setArchetype(entry.key)}
                aria-pressed={entry.key === archetype}
              >
                <span className="portrait-silhouette" data-archetype={entry.key} aria-hidden="true" />
                <span>
                  <strong>{entry.name}</strong>
                  <small>&ldquo;{entry.nickname}&rdquo; · {entry.role}</small>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="creator-panel identity-panel" aria-labelledby="identity-heading">
          <div className="panel-heading">
            <span className="step-number">02</span>
            <h2 id="identity-heading">Make it yours</h2>
          </div>
          <label>
            Character name
            <input value={name} onChange={(event) => setName(event.target.value)} maxLength={24} required />
          </label>
          <label>
            Street nickname <span>Optional</span>
            <input value={nickname} onChange={(event) => setNickname(event.target.value)} maxLength={16} />
          </label>

          <div className="choice-grid">
            <label>
              Skin tone
              <select value={skinTone} onChange={(event) => setSkinTone(event.target.value)}>
                <option value="deep">Deep</option>
                <option value="medium">Medium</option>
                <option value="light">Light</option>
              </select>
            </label>
            <label>
              Hair
              <select value={hairstyle} onChange={(event) => setHairstyle(event.target.value)}>
                <option value="fade">Fade</option>
                <option value="locs">Locs</option>
                <option value="waves">Waves</option>
                <option value="braids">Braids</option>
              </select>
            </label>
            <label>
              Facial hair
              <select value={facialHair} onChange={(event) => setFacialHair(event.target.value)}>
                <option value="clean">Clean</option>
                <option value="goatee">Goatee</option>
                <option value="beard">Beard</option>
              </select>
            </label>
            <label>
              Outfit
              <select value={outfit} onChange={(event) => setOutfit(event.target.value)}>
                <option value="black-tee">Black tee</option>
                <option value="workshirt">Work shirt</option>
                <option value="varsity">Varsity jacket</option>
                <option value="streetwear">Streetwear</option>
              </select>
            </label>
          </div>
        </section>

        <aside className="creator-panel preview-panel" aria-label="Character preview">
          <div className="preview-art" data-archetype={archetype}>
            <span className="preview-ring" />
            <span className="preview-person" aria-hidden="true" />
          </div>
          <div className="preview-copy">
            <p className="eyebrow">{selected.role}</p>
            <h2>{name || selected.name}</h2>
            {nickname && <p className="nickname">&ldquo;{nickname}&rdquo;</p>}
            <p>{selected.summary}</p>
          </div>
          <dl className="attribute-preview">
            {Object.entries(selected.attributes).map(([attribute, value]) => (
              <div key={attribute}>
                <dt>{attribute.replace(/([A-Z])/g, " $1").replace("street Smarts", "Street Smarts")}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button" type="submit" disabled={submitting}>
            {submitting ? "Saving character…" : "Enter South Cannon"}
          </button>
        </aside>
      </form>
    </main>
  );
}
