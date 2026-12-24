/* Fenêtres, sur tous les sites : elles ne se ferment jamais toutes seules.
   1. Sélectionner un texte et relâcher la souris hors de la fenêtre n'est pas un clic dehors.
   2. Dès que quelque chose est écrit ou changé, un clic dehors ne ferme plus : il faut Fermer, Annuler ou Enregistrer. */
(function(){
  "use strict";
  if(window.__fenetres)return;window.__fenetres=true;
  var bas=null,haut=null,ecrit=new WeakSet();
  function fond(e){return e&&e!==document.body&&e.nodeType===1&&(e.tagName==="DIALOG"||e.getAttribute("role")==="dialog"||e.getAttribute("aria-modal")==="true"||!!e.querySelector(':scope>[role="dialog"]'))}
  addEventListener("pointerdown",function(e){bas=e.target;haut=null},true);
  addEventListener("pointerup",function(e){haut=e.target},true);
  addEventListener("click",function(e){
    var t=e.target,b=bas,h=haut;bas=haut=null;
    if(!fond(t)||!e.isTrusted)return;
    var dedans=function(n){return n&&n!==t&&t.contains(n)};
    if(dedans(b)||dedans(h)||ecrit.has(t)){e.stopImmediatePropagation();e.preventDefault()}
  },true);
  ["input","change"].forEach(function(n){addEventListener(n,function(e){
    var c=e.target;if(!c||!c.closest||c.type==="search")return;
    for(var d=c.parentElement;d;d=d.parentElement)if(fond(d))ecrit.add(d);
  },true)});
  addEventListener("close",function(e){ecrit.delete(e.target)},true);
})();
