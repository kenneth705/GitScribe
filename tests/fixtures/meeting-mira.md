## intro
The rain hammers the harbour roof.
MIRA: You're late. #mood:annoyed
<<set $met_mira = true>>
<<if $reputation > 2>>
    MIRA: Still, I'm glad it's you.
<<else>>
    MIRA: Don't make a habit of it.
<<endif>>
- "I got lost." -> lost
- "None of your business." <<if $reputation > 2>> #rude
    PLAYER: None of your business.
    <<set $reputation -= 1>>
    -> rude
- "Let's just go."
    PLAYER: Let's just go.
MIRA: Fine. Follow me.
<<shake_camera 0.5>>
-> vault

## lost
MIRA: In the drowned city? Everyone's lost.
-> vault

## rude
MIRA: Charming.
-> vault

## vault
MIRA: Here it is. The vault.
