// Meeting Mira: exported by GitScribe from Dialogue/meeting-mira.md. Edit the source, not this file.
VAR met_mira = false
VAR reputation = 0

-> intro

=== intro ===
The rain hammers the harbour roof.
MIRA: You're late. #mood:annoyed
~ met_mira = true
{
- reputation > 2:
    MIRA: Still, I'm glad it's you.
- else:
    MIRA: Don't make a habit of it.
}
+ [I got lost.]
    -> lost
+ {reputation > 2} [None of your business.] #rude
    PLAYER: None of your business.
    ~ reputation = reputation - 1
    -> rude
+ [Let's just go.]
    PLAYER: Let's just go.
-
MIRA: Fine. Follow me.
#shake_camera: 0.5
-> vault

=== lost ===
MIRA: In the drowned city? Everyone's lost.
-> vault

=== rude ===
MIRA: Charming.
-> vault

=== vault ===
MIRA: Here it is. The vault.
-> END
