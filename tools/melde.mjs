// Meldet einen Fund als Issue: node tools/melde.mjs "Titel" bericht.md (Zugang in GH_TOKEN)
// Ist schon eine Meldung mit dem Titel offen, kommt Neues als Kommentar dazu. Derselbe Fund wird nicht wiederholt.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const inhalt = t => (t ?? '').split('\n').slice(1).join('\n').trim(); // die erste Zeile nennt nur den Tag

export async function melde(
  titel,
  text,
  { token, repo = process.env.GITHUB_REPOSITORY || 'pbfman/rentspannt', holen = fetch },
) {
  const api = async (pfad, body) => {
    const r = await holen(`https://api.github.com/repos/${repo}/issues${pfad}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'rentspannt-wertesuche',
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!r.ok) throw new Error(`GitHub antwortet mit ${r.status}`);
    return r.json();
  };
  const offen = (await api('?state=open&per_page=100')).find(i => i.title === titel && !i.pull_request);
  if (!offen) {
    await api('', { title: titel, body: text });
    return 'neu gemeldet';
  }
  const schon = [offen.body, ...(await api(`/${offen.number}/comments?per_page=100`)).map(k => k.body)];
  if (schon.some(s => inhalt(s) === inhalt(text))) return `schon gemeldet in #${offen.number}`;
  await api(`/${offen.number}/comments`, { body: text });
  return `ergänzt in #${offen.number}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [titel, datei] = process.argv.slice(2);
  console.log(await melde(titel, readFileSync(datei, 'utf8').trim(), { token: process.env.GH_TOKEN }));
}
