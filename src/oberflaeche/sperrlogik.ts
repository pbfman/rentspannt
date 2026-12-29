// Wann sperrt die App? Reine Logik ohne Android, damit sie sich testen lässt.
export class Sperrlogik {
  zu: boolean;
  private weg = 0;
  private fragt = false;
  constructor(
    private minuten: () => string,
    private melde: (zu: boolean) => void,
    private jetzt: () => number = Date.now,
  ) {
    this.zu = minuten() !== 'aus';
  }

  private setze(zu: boolean) {
    if (this.zu !== zu) {
      this.zu = zu;
      this.melde(zu);
    }
  }

  // Die Abfrage selbst schickt die App kurz in den Hintergrund. Das darf nicht wieder sperren.
  wechsel(aktiv: boolean) {
    if (this.fragt) return;
    if (!aktiv) {
      this.weg = this.jetzt();
      return;
    }
    const m = this.minuten();
    if (this.weg && m !== 'aus' && this.jetzt() - this.weg >= Number(m) * 60_000) this.setze(true);
    this.weg = 0;
  }

  // Ein Fehler der Abfrage lässt die App gesperrt, aber der Knopf „Entsperren“ geht weiter
  async oeffne(frage: () => Promise<boolean>, nachlauf = 700) {
    if (this.fragt || !this.zu) return;
    this.fragt = true;
    try {
      if (await frage()) this.setze(false);
    } catch {
      /* bleibt gesperrt */
    } finally {
      await new Promise(ok => setTimeout(ok, nachlauf)); // verspätete Meldung „wieder im Vordergrund“ abwarten
      this.fragt = false;
      this.weg = 0;
    }
  }
}
