# Everywhen NG (Unofficial) Foundry VTT system

Everywhen NG is an unofficial fork of the [Everywhen system](https://github.com/waryjack/ewhen08x) for Foundry VTT, written by Chris Clouser. Like the original, it is a system for the *Everywhen* RPG from Filigree Forge, based on *Barbarians of Lemuria* written by Simon Washbourne.

Everywhen NG is a separate Foundry system with its own id, `ewhen-ng`. It installs into its own folder next to the original Everywhen system (`ewhen`), so you can have both installed, and updating or installing one never replaces the other.

The system takes a low-automation approach, with the focus on a character sheet to manage the basics, the unique initiative and damage tracking, and dice rolling. Targeting and automatic damage stuff is not currently implemented (may be a future wishlist item).

## Special Thanks

* Thanks to *johannes* for contributions, major features, and bugfixes! 
* Thanks to *Gyaile* for the French translation files!

# Installing

Everywhen NG is not listed in Foundry's package browser. To install it, open **Game Systems** on Foundry's setup screen, choose **Install System**, and paste this manifest URL:

```
https://github.com/michalzc/ewhen08x/releases/latest/download/system.json
```

**Update** on the setup screen then fetches new Everywhen NG releases from this repository.

# Moving a world from Everywhen

A world records the system it runs on, and a system cannot change that from inside the world, so moving a world from the original Everywhen system (`ewhen`) to Everywhen NG (`ewhen-ng`) takes a few manual steps:

1. **Back up the world.** Copy the world's folder, `Data/worlds/<world-id>/` in your Foundry user data folder, somewhere safe. This is how you go back if something goes wrong.
2. Install Everywhen NG (see [Installing](#installing)).
3. Shut Foundry down, so it does not overwrite the file you are about to edit.
4. Open `Data/worlds/<world-id>/world.json` in a text editor and change `"system": "ewhen"` to `"system": "ewhen-ng"`.
5. In the same file, the `packs` list holds the world's compendium packs. Change `"system": "ewhen"` to `"system": "ewhen-ng"` in every pack that has it, or those actor and item compendiums disappear from the world after the move.
6. Start Foundry and open the world as a Gamemaster. Everywhen NG copies the world's system settings (dice type, initiative and priority options, resource tracks, custom names) from Everywhen and shows a notice when it does. This happens once: later changes you make in Everywhen NG are kept.

Heroes, rivals, toughs, rabble and vehicles, and all their items, carry over unchanged.

Notes:

* Actors and items whose sheet was picked by hand (in the sheet's configuration) open with the default Everywhen NG sheet.
* A world that never changed its Everywhen system settings has no stored `ewhen.allSettings` record to copy, so no migration notice appears.
* The world keeps the original Everywhen settings record. To switch the world back, set `system` to `ewhen` again in `world.json` and in its packs; the original system finds its settings as they were before the move.

# Using the System

## Actor Types
There are two types of Actors in the game: *character* and *vehicle*. 

### Characters
Characters can be toggled to "Tough" or "Rabble", but all of the individual characters (hero, rival, tough, and rabble) share a single sheet, which displays differing information based on type. Character sheets are live, with drag/drop enabled. 

**Note**: currently the "Armor Bonus" field on the miscellaneous details tab *includes* the bonus from equipped accessories, so take that into account if making an adjustment. Future iterations will fix that. 

### Vehicles
Vehicles have one type of sheet; a simple two-pane sheet with vehicle information. All vehicles show a shield track at this point; future updates will allow that to be toggled.

To set the vehicle's frame track, adjust the *Frame* stat in the left-hand pane. Frame tracks always have a minimum value of 5, however.

## Item Types
There are a number of item types:

* Trait: this type is used for boons and flaws
* Career: this type is used for careers; future updates will *probably* fold this into traits
* Power: this type is for arcane / faith / psionic powers, etc.
* Weapon
* Armor
* Equipment: this is for non-weapon / non-armor gear

## Setting Modifiers

For **Items**, bonuses and penalties are factored separately, so use positive numbers for each. 

## Editing Items
Click on the name of the item to open the item editor window. Note: since the only useful info for a Career is its name, they can be edited inline rather than popping up a window.  

# Rolling Dice

## Modifiers
**Note**: The general modifier field accepts both positive and negative numbers. 

## Attribute and General Rolls
Dice rolls can be triggered from the die icon on the character sheet, or by clicking on an attribute name or combat ability name. 

## Weapon and Armor Damage
Click on the weapon or armor image in inventory to roll weapon damage or armor protection, respectively. 

# System Settings

There are several optional settings available for the system - most of which I hope are self-explanatory (at least if you know Everywhen):

* Dice Type: pick the base dice rolled for tests - you can choose 2d6, 2d10, 2d12, and 3d6
* Use 1d6 for Initiative: overrides the above selection for initiative rolls only (useful for Barbarians of Lemuria and Honor+Intrigue)
* Attribute Initiative Bonus: select the _attribute_ that adds to initiative
* Combat Ability Initiative Bonus: select the _combat ability_ that adds to initiative
* Custom attributes for combat abilities: set which attribute is automatically selected when triggering a roll by clicking on a combat ability (e.g., if you set the "Custom Melee Attribute" to "Mind" then "Mind" will be pre-selected in the roll dialog when you click the "Melee" ability to make a dice roll). **Note**: this is currently not enabled for Initiative, due to potential confusion about the already existing "Initiative Bonus" settings listed above. Future updates should straighten that out.
* Enable Priority Roll Initiative: enables priority roll, instead of straight descending initiative order - see _Everywhen_, page 35. 
* Reroll Initiative Every Round: choose whether to reroll each round, or keep the same initiative order for the whole combat
* Resource tracks: depending on the setting/game you run, you can enable or disable certain resource tracks and pools, including **Resolve**, **Critical** tracks, and the different point pools (Hero Points, Arcana Points, etc.)
* Display Scale: you can hide scale indicators if you're not using the Scale rules for your particular game; this is just a cosmetic tweak for the sheet displays
* Enable Credit Rating: this hides currency info on the sheet (as the hint says) if credit rating is being used instead
* Rabble Lifeblood: here you can set Rabble default lifeblood amounts to whatever your setting or game calls for

## Custom Attribute/Ability Names

It is possible to customize the display names of the 4 main and combat abilities in Settings. This will affect the *displayed* name of the attributes used in the system - e.g., if you set the custom name for **Strength** to be **Power**, then it will display as "Power" in the character, roll, and item sheets.

Custom ability names is functional for characters only, not for vehicles. 

*Note*: there may be issues with non-English localized systems; if so, please report them!

# Todo

* Incorporating encumbrance / weight counting
* Weights and costs for weapons and armor (there, but not wired in yet)
* Localization fixes
* Refactoring and cleanup - ugly hacky code.
