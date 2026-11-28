/*!
 * schnee.js - Schneefall für beliebige Webseiten (ohne Bibliotheken)
 *
 * Einbinden:
 *   <script src="schnee.js" defer></script>
 *
 * Optionale Einstellungen:
 *   data-anzahl="120"   Anzahl Flocken auf großen Bildschirmen (0-1000)
 *   data-tempo="1"      Fallgeschwindigkeit (0.5 = langsam, 2 = schnell)
 *   data-wind="0"       seitliches Treiben in Pixel/Sekunde (negativ = nach links)
 *   data-zindex="9999"  Ebene, auf der der Schnee liegt
 *
 * Steuern per JavaScript:
 *   Schnee.start();  Schnee.stop();  Schnee.umschalten();
 */
(function () {
  'use strict';

  if (window.Schnee) return; // doppeltes Einbinden verhindern

  var script = document.currentScript;

  function zahl(name, standard) {
    var wert = script ? parseFloat(script.getAttribute('data-' + name)) : NaN;
    return isFinite(wert) ? wert : standard;
  }

  var einstellung = {
    anzahl: Math.min(1000, Math.max(0, zahl('anzahl', 120))),
    tempo: Math.max(0, zahl('tempo', 1)),
    wind: zahl('wind', 0),
    zIndex: zahl('zindex', 9999)
  };

  var canvas = null;
  var ctx = null;
  var flocken = [];
  var breite = 0;
  var hoehe = 0;
  var letzteZeit = null;
  var animation = 0;

  // Eine Flocke einmal vorzeichnen, das spart Rechenzeit.
  // Der bläuliche Rand macht sie auch auf hellem Hintergrund sichtbar.
  function erzeugeBild() {
    var bild = document.createElement('canvas');
    bild.width = bild.height = 32;
    var c = bild.getContext('2d');
    var verlauf = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    verlauf.addColorStop(0, 'rgba(255,255,255,1)');
    verlauf.addColorStop(0.5, 'rgba(235,245,255,0.95)');
    verlauf.addColorStop(0.75, 'rgba(150,185,230,0.6)');
    verlauf.addColorStop(1, 'rgba(150,185,230,0)');
    c.fillStyle = verlauf;
    c.fillRect(0, 0, 32, 32);
    return bild;
  }

  var flockenBild = null;

  function neueFlocke(irgendwo) {
    var radius = 1.5 + Math.random() * 3.5;
    return {
      x: Math.random() * breite,
      y: irgendwo ? Math.random() * hoehe : -radius * 2,
      radius: radius,
      fall: 15 + radius * 14,               // große Flocken fallen schneller
      phase: Math.random() * Math.PI * 2,   // für das Hin- und Herschaukeln
      schaukeln: 10 + Math.random() * 25,
      deckkraft: 0.6 + Math.random() * 0.4
    };
  }

  function anpassen() {
    var alteBreite = breite;
    var alteHoehe = hoehe;
    var dpr = window.devicePixelRatio || 1;

    breite = canvas.clientWidth;
    hoehe = canvas.clientHeight;
    canvas.width = Math.round(breite * dpr);
    canvas.height = Math.round(hoehe * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // vorhandene Flocken auf die neue Größe verteilen
    if (alteBreite && alteHoehe) {
      flocken.forEach(function (f) {
        f.x *= breite / alteBreite;
        f.y *= hoehe / alteHoehe;
      });
    }

    // auf kleinen Bildschirmen weniger Flocken
    var soll = Math.round(einstellung.anzahl * Math.max(0.35, Math.min(1, breite / 1200)));
    while (flocken.length < soll) flocken.push(neueFlocke(true));
    flocken.length = soll;
  }

  function zeichnen(zeit) {
    // Zeitschritt begrenzen, damit nach einem Tabwechsel nichts springt
    var dt = letzteZeit === null ? 0 : Math.min((zeit - letzteZeit) / 1000, 0.05);
    letzteZeit = zeit;

    ctx.clearRect(0, 0, breite, hoehe);

    for (var i = 0; i < flocken.length; i++) {
      var f = flocken[i];
      f.phase += dt;
      f.y += f.fall * einstellung.tempo * dt;
      f.x += (Math.sin(f.phase) * f.schaukeln + einstellung.wind) * dt;

      if (f.y > hoehe + f.radius) {
        f = flocken[i] = neueFlocke(false);
      }
      // seitlich hinaus -> auf der anderen Seite wieder herein
      if (f.x > breite + f.radius) f.x = -f.radius;
      else if (f.x < -f.radius) f.x = breite + f.radius;

      ctx.globalAlpha = f.deckkraft;
      ctx.drawImage(flockenBild, f.x - f.radius, f.y - f.radius, f.radius * 2, f.radius * 2);
    }

    animation = window.requestAnimationFrame(zeichnen);
  }

  function start() {
    if (canvas) return;
    if (!document.body) {
      document.addEventListener('DOMContentLoaded', start, { once: true });
      return;
    }

    canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    // pointer-events:none -> Links und Buttons bleiben anklickbar
    canvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;' +
      'margin:0;padding:0;border:0;background:transparent;pointer-events:none;' +
      'z-index:' + einstellung.zIndex;
    document.body.appendChild(canvas);

    ctx = canvas.getContext('2d');
    flockenBild = flockenBild || erzeugeBild();
    flocken = [];
    breite = hoehe = 0;
    letzteZeit = null;
    anpassen();
    window.addEventListener('resize', anpassen);
    animation = window.requestAnimationFrame(zeichnen);
  }

  function stop() {
    document.removeEventListener('DOMContentLoaded', start);
    if (!canvas) return;
    window.cancelAnimationFrame(animation);
    window.removeEventListener('resize', anpassen);
    canvas.remove();
    canvas = ctx = null;
  }

  window.Schnee = {
    start: start,
    stop: stop,
    umschalten: function () { if (canvas) stop(); else start(); }
  };

  // Wer im System "Bewegung reduzieren" eingestellt hat, bekommt keinen Autostart.
  var wenigerBewegung = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!wenigerBewegung) start();
})();

