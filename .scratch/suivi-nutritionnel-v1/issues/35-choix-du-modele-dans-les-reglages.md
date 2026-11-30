# 35: Choix du modèle d'IA dans les Réglages

**What to build:** Dans Réglages, une page « Modèle d'IA » me laisse choisir le modèle qui analyse mes Repas (et
éventuellement celui qui rédige les Objectifs et le Rendez-vous du samedi). La liste est triée du moins cher au plus
cher, avec le prix indicatif de chacun. Mon choix reste fixé jusqu'à ce que je le change ; les autres modèles restent
des secours automatiques si le mien ne répond pas.

**Blocked by:** 28 (banc d'essai : prix et qualité mesurés le 30/11/2026, voir `docs/banc-d-essai-modeles.md`).
Demande une build (nouvel écran) : à livrer avec la prochaine (ticket 30).

**Status:** needs-triage

## Idée de départ (30/11/2026)

Ordre proposé par l'utilisateur, du moins cher au plus cher : gpt-6-luna, claude-haiku-5.5, gpt-6.1-terra,
gpt-6.2-sol, claude-sonnet-5.5, gemini-4-hydrogen, puis les plus chers (gpt-6.2-astra…). Défaut : gpt-6.1-terra
(le plus juste au banc d'essai, environ 0,82 $ pour 150 analyses par mois).

## Pistes à trancher (grill)

- [ ] Un seul choix, ou deux (analyse des Repas / rédaction des Objectifs et du Rendez-vous) ?
- [ ] Liste fermée côté serveur (seuls les modèles connus et testés, jamais un identifiant libre : garde-fou contre
      un modèle très cher ou sans image) ; qui la met à jour, et comment (constante dans le code, secret) ?
- [ ] Prix affichés : figés dans l'app (date du relevé), ou relus depuis le catalogue OpenRouter ?
- [ ] Secours : le modèle choisi en premier, puis les autres de la liste par défaut, sans doublon ?
- [ ] Modèles sans photo ou peu fiables sur photo (gpt-6-luna au banc d'essai) : avertissement à côté du nom ?
- [ ] Où vit le choix : une colonne dans les réglages de l'utilisateur (nouvelle migration), lue par les Edge
      Functions ; synchro et hors ligne comme les autres réglages.
- [ ] Export : inclure le choix ?

## Critères d'acceptation (à préciser après le grill)

- [ ] Je choisis un modèle dans Réglages ; mes analyses suivantes passent par lui (visible dans OpenRouter).
- [ ] Un identifiant de modèle hors de la liste est refusé par le serveur.
- [ ] Si mon modèle échoue, un secours répond, comme aujourd'hui.
