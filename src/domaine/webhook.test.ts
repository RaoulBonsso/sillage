import { describe, expect, it } from "vitest";
import { estAdressePrivee, messageEtape, verifierAdresse } from "./webhook";

describe("estAdressePrivee", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255", "::1", "::", "fe80::1", "fc00::1", "fd12::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "ff02::1", "pas une ip"])(
    "%s est refusée",
    (ip) => expect(estAdressePrivee(ip)).toBe(true),
  );
  it.each(["93.184.216.34", "8.8.8.8", "172.32.0.1", "2606:4700:4700::1111", "::ffff:8.8.8.8"])("%s est publique", (ip) => expect(estAdressePrivee(ip)).toBe(false));
});

describe("verifierAdresse", () => {
  it("accepte une adresse publique en https", () => {
    expect(verifierAdresse(" https://hooks.slack.com/services/T/B/x ")).toEqual({ ok: true, url: "https://hooks.slack.com/services/T/B/x", format: "slack" });
    expect(verifierAdresse("https://n8n.exemple.fr/webhook/abc")).toMatchObject({ ok: true, format: "json" });
  });

  it("refuse http, les identifiants dans l'adresse et le texte libre", () => {
    for (const u of ["http://n8n.exemple.fr/x", "https://moi:secret@exemple.fr/x", "pas une adresse", "", "ftp://exemple.fr"]) expect(verifierAdresse(u).ok, u).toBe(false);
  });

  it("refuse les adresses internes, sous toutes leurs écritures", () => {
    const internes = [
      "https://localhost/x", "https://api.localhost/x", "https://127.0.0.1/x", "https://2130706433/x", "https://0x7f.1/x", "https://10.0.0.4/x", "https://172.20.1.1/x",
      "https://192.168.1.9/x", "https://169.254.169.254/latest/meta-data", "https://0.0.0.0/x", "https://[::1]/x", "https://[::ffff:127.0.0.1]/x", "https://serveur/x",
      "https://nas.local/x", "https://db.internal/x", "https://localhost./x", "https://8.8.8.8/x",
    ];
    for (const u of internes) expect(verifierAdresse(u).ok, u).toBe(false);
  });
});

describe("messageEtape", () => {
  const evenement = { entreprise: "Acme <BTP> & fils", de: "envoyee", vers: "entretien", le: "2027-01-01T10:00:00.000Z" } as const;

  it("compose un événement JSON stable pour n8n", () => {
    expect(messageEtape(evenement, "json")).toEqual({ type: "candidature.etape", entreprise: "Acme <BTP> & fils", de: "envoyee", vers: "entretien", le: "2027-01-01T10:00:00.000Z" });
  });

  it("compose une phrase lisible pour Slack, caractères spéciaux échappés", () => {
    const { text } = messageEtape(evenement, "slack") as { text: string };
    expect(text).toContain("Acme &lt;BTP&gt; &amp; fils");
    expect(text).toMatch(/Entretien/);
  });
});
