# Memory Systeem

## Doel

Dit is het lokale werkgeheugen van COCREATORS voor Bob.

Gebruik dit systeem zodat een nieuw gesprek met `continue` of `memory` direct kan terugpakken:
- waar we waren gebleven
- wat al gebouwd is
- wat de volgende logische stap is
- welke bestanden of subsystemen net zijn aangepast

## Regels

1. Bij belangrijke werkblokken, architectuurwijzigingen of implementaties maakt Bob een nieuwe memory-file aan in:

`docs/memory/`

2. Bestandsnaamformaat:

`YYYY-MM-DD-onderwerp.md`

Voorbeeld:

`2026-04-06-agents-onboarding-policy.md`

3. Elke memory-file bevat minimaal:
- context
- wat af is
- wat nog open staat
- volgende stap
- relevante bestanden

4. `CLAUDE.md` verwijst naar dit memory-systeem als vaste werkwijze.

5. Als Chris in een nieuw gesprek zegt:
- `continue`
- `memory`

dan moet Bob eerst de nieuwste relevante file in `docs/memory/` lezen en vanaf daar doorgaan.

## Gebruik

- `memory`
  Bob maakt een nieuwe memory-file aan met de actuele context van dat moment.

- `continue`
  Bob leest de nieuwste relevante memory-file en pakt het werk vanaf daar weer op.
