# Ryzen Miner Helmets 2.0.1 (fix release for 2.0.0)

Install over 2.0.0 - same pack IDs, so existing worlds update automatically.

## Fixed
- **Wrong item names** (raw keys like `item.ryzen:miner_flare.name` instead of "Miner's Flare"):
  every item now has its name set directly on the item (`minecraft:display_name`), and the flare block too,
  so names show correctly even if the language file isn't picked up.
- **Ghost light spots:** the invisible light could stay in the world for ever after a crash, closing the world
  while wearing a helmet, teleporting, dying far away or changing dimension. Every light is now saved and
  removed automatically the next time its area is loaded.
- **Equip sound on join:** the helmet "clank" no longer plays every time you join or respawn while already wearing a helmet.
- **Light block drops:** the invisible light block can never drop an item (e.g. if moved by a piston).
