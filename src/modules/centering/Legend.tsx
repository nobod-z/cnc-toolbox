/** Units, signs and orientation, opened on demand in a native popover. */
export function Legend() {
  return (
    <>
      <button type="button" className="ctr-button" popoverTarget="ctr-legend">
        Legenda
      </button>
      <section id="ctr-legend" className="ctr-legend" popover="auto" aria-labelledby="ctr-legend-title">
        <h2 id="ctr-legend-title">Legenda</h2>
        <dl>
          <dt>Jednotky</dt>
          <dd>Odchýlky sa zadávajú v µm, posun je v mm. 1 µm = 0,001 mm.</dd>
          <dt>Znamienko</dt>
          <dd>+ znamená viac stlačený dotyk odchýlkomera.</dd>
          <dt>Orientácia</dt>
          <dd>
            Pohľad zhora, +X vpravo, +Y hore. C0° leží na +X, uhly rastú proti smeru hodinových
            ručičiek (CCW).
          </dd>
          <dt>Posun</dt>
          <dd>
            O koľko posunúť vreteno z aktuálnej polohy do stredu prvku. Šípka ukazuje smer, jej dĺžka
            je orientačná.
          </dd>
          <dt>Diera</dt>
          <dd>Vreteno sa posúva od miesta s väčšou odchýlkou.</dd>
          <dt>Čap</dt>
          <dd>Vreteno sa posúva k miestu s väčšou odchýlkou.</dd>
          <dt>Chyba preloženia</dt>
          <dd>
            Najväčšia odchýlka bodu od vypočítanej kružnice, dostupná od 4 bodov. Spôsobí ju zlé
            meranie alebo ovalita. Od 5 bodov tabuľka ukazuje chybu každého bodu; označený bod je
            upozornenie, nie dôkaz.
          </dd>
        </dl>
        <button
          type="button"
          className="ctr-button"
          popoverTarget="ctr-legend"
          popoverTargetAction="hide"
        >
          Zavrieť
        </button>
      </section>
    </>
  );
}
