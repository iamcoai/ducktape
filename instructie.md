Ik wil een combine merge van de volgende github projecten:
- curl -fsSL https://openclaw.ai/install.sh | bash
- https://github.com/open-webui/open-webui.git
- https://github.com/andrewyng/context-hub
- https://github.com/volcengine/OpenViking

Dit moet namelijk een template worden van een AI Native Workspace waarin een algemene AI Agent als orchestrator en Chief of Staff, samen met de gebruiker alle functionaliteiten van het dashboard kan aanpassen, optimaliseren en agents kan aansturen in specifieke expertises.

Wat vereisten zijn:
- Nextjs app router
- Typescript
- Eslint
- Tailwind CSS
- ShadCN Alle components pre-installed
- REM Design ipv pixels
- Geen container in container in container design
- left sidepanel menu als menu
- Mobile Repsonsive Design
- Websockets realtime gesynced zijn zodat we zowel de orchestrator agent als de specifieke agents in realtime het werk kunnen zien doen

Webapp dashboard pages zijn : 
- Algemene Dashboard Page
- Chat interface page mbv VERCEL SDK met token streaming sessions zoals in de openclaw gateway dashboard
- Kanban voor task tracking met alle MVP functionliteiten zoals LINEAR
- Knowledge Base met filesystem explorer en document editor
- Agents page hebben waar Agents aangemaakt kunnen worden met een organogram overview 
- Alles werkt via openrouter streaming dus we kunnen alle AI SDKS van Vercel gebruiken en icm met OPenwebui interface paginas combineren zodat we echt “best of both worlds” krijgen van alle github projecten die we eerst forken, volledig analyseren, erna dus met bovenstaande vereisten meerdere PRDS maken:
- FRONT-END PRD
- BACK-END PRD
- USERFLOW- PRD
- AI AGENTS - PRD
- TOKEN STREAMING SESSIONS PRD
- USAGE ANALYTICS - PRD
- AUthentication - PRD
- Authorisation - PRD

Het uiteindelijke doel is het creeren van een docker container image die als template geld voor een volledige AI NAtive WOrkspace setup die we na installatie volledig kunnen updaten met alle bedrijfskennis van een potentiele klant.

Dit moet obv het invoeren van hun website url en scraping vervolgens allemaal geupdate worden geautoamtiseerd, denk hierbij aan alleq blog artikelen, dienst paginas, branding, tone ofe voice documenten allemaal te extraheren als een “admin” feature die wij kunnen gebruiken om de docker container template volledig op maat op te leveren.

Gedraag je als een researcher met software architect expertise die meedenkt hoe we dit zo lean mogelijk kunnen neerzetten en jij bouwt hiervoor het hele plan, van a - tot z in oplevering.  gebruik ULTRATHINk en delegeer taken aan subagents en ontwikkel je eigen /plan met checklist en subtaken die je zelf afvinkt om dit volledige proces te bouwen en op te leveren zodat ik als eindresultaat deze docker container image van je ontvang die uiteraard na het bouwen ook volledig zelf heb getest en gevalideerd op errors zodat we dit direct erna kunnen opleveren aan de klant nadat ik zelf de website url heb toegevoegd en de docker container image // het dashboard dus volledig op maat is geupdate.