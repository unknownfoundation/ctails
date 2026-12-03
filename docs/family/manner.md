# Drawing and Motion

Each product draws its scenes from the family cloud and forms, using its own palette. The same animal or logo keeps its shape across the products.

## Drawing Rules

Build an object from flat, rounded shapes. Keep one main object in view and group repeated things so their groups read at a glance.

1. Use the circle, square, triangle, diamond and family cloud as base forms.
2. Use a small set of solid fills. Give a side a darker tone of the same colour.
3. Overlap shapes for depth and put a darker flat shadow down and to the right.
4. Cut details through to the ground or use a stripe. Soup diagrams use lines for zone edges and links.
5. Round nested corners to fit. Use a straight cut as an accent.
6. Give each object one detail with character. Keep the silhouette clear when small and hide fine detail where the component calls for it.

## Product Palettes

The palettes assign a ground, object colours and ink to each product. Open the [palette tokens](../../src/family/tokens/palettes.tokens.json) to change a role or inspect its contrast pair.

| Product | Ground | Object and Ink Treatment |
|---|---|---|
| Cloud Soup | White paper | Yellow and blue as printed inks, green where they overprint, and blue-black text. |
| Cloud Balloon | Day sky | Yellow, navy and cloud white with deeper sky bands. |
| Cloud Forest | Night | Green, gold and wood rings with cream text. |
| Cloud Sunset | Dusk | Violet sky bands with coral, rose and warm white. |

## Logos and Icons

Each logo puts its product drawing on the family cloud. The smaller bar form enlarges the product shape and drops the fine detail. Use the [family asset registry](../../src/family/assets/assets.json) to find the two versions. AWS artwork keeps its original shapes and serves as a [service label](icons.md).

Soup's diagrams put AWS artwork on light rounded backings and use the product inks for links and zone edges. The zone interiors use the page's paper ground.

## Animals

A portrait is an animal's head inside its medallion. A figure is the full animal and has separate pieces for its movement, expression and props. The family artwork supplies both in a common ink and ring colour. [Shared Files](contract.md#shared-files)

A portrait beside a player's printed name is decorative. Forest draws animals and names separately for its seats. In setup, pressing a portrait or name cycles the available choices and passes over choices other seats hold. Balloon shows one animal with the aerostat.

## Motion

Use the [motion scale](../../src/family/tokens/scale.tokens.json) for durations and curves. Move through transform and opacity.

| Tempo | Use |
|---|---|
| Short | A press, control state, dialog or opening row. |
| Long | An entrance, a turn of a drawn object or a change of scene. Travel at least an object's length where it moves across the scene. |
| Direct | A dragged part follows the pointer, as the sun does on Sunset's date dial. |

A replayable drawing plays when it returns after leaving the window. Some product drawings also respond to a press. The drawing keeps its decorative role. A timer can pulse near the end of an answer. On Balloon's summit the rays rotate during the end scene. [Animation Cases](../cloudballoon/cases.md#motion)

## Product Variations

Each product chooses its layout, its own type from the family faces, and which family drawings it uses. Its corner forms, shadows and motion follow the shared rules.

| Product | Illustration and Motion |
|---|---|
| Cloud Soup | The bowl raises the area's abbreviations after the entrance and when pressed. Diagrams keep flat zones with drawn links. |
| Cloud Balloon | The entrance clouds part within the scene band on a phone. Press the sun to open its rays, the masthead to replay its rise or the score aerostat to light its burner. |
| Cloud Forest | Firs grow into view. A table sheet opens from the pile when it is visible. At the end the podium plays seats in reverse placing, with a lantern cue and each animal's move sound. A press skips the ceremony or replays an animal's move. |
| Cloud Sunset | The sun follows the date dial. Press either sun or a landmark to replay its own motion. The heron pecks on the first two presses and flies away on the third. |
