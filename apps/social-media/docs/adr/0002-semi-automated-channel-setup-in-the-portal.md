# Semi-automated Channel setup in the portal

Status: accepted (2026-11-10, issues [#62](https://github.com/Garzafox/PerfectGenlabs/issues/62) and
[#72](https://github.com/Garzafox/PerfectGenlabs/issues/72))

A person creates each Instagram Channel in the Instagram app. The portal does all other steps. Instagram has no API to
create accounts, and its Terms forbid automated sign-ups, so a bot sign-up puts every Channel at risk. We do the setup in
the portal, not in CLI scripts or wizards, so that the team uses one tool.

## Steps

1. **Nueva Persona** (built): the person enters gender, Home city and Origin. The portal suggests names and handles that
   fit the place and the origin. The person picks one or types one. The portal saves the Persona and its Channel with
   the mail address `<handle>@creators.perfect-genlabs.com`.
2. The person creates the Instagram account with that handle and mail address.
3. The portal shows the verification code from the Persona inbox.
4. The portal switches the account to professional and public, after the person authorizes it.
5. The portal adds the account to the business portfolio and gives Meta access.
6. The portal connects the Channel with Unified login. See [ADR 0001](0001-instagram-unified-login.md).

## How we build it

We build one step, try it with a real Channel, and then choose the next step. We do not design all steps before the
first step works. The earlier full plans broke on the first real problem each time.
