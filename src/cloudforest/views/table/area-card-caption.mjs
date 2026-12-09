// A card names its area through the same field as the reference site.
export function renderAreaCardCaption({area,name,escape}) {
  return '<span class="caption" data-caption="area" data-field="cloudsoup/index.json#areas[id='+
    escape(area)+'].name"><span class="caption-text">'+escape(name)+'</span></span>';
}
