// Partie 5 : scores, statistiques, résultat et replay
var CLE = "nim_parties";
var demo = null;      // parties d'exemple (jamais enregistrées)
var partie = null;    // partie affichée
var etape = 0;        // coup affiché dans le replay

function el(id) { return document.getElementById(id); }

// protège contre du code HTML caché dans un pseudo ou un fichier
function texte(t) {
  return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
}

function lire() {
  if (demo) return demo;
  try { return JSON.parse(localStorage.getItem(CLE)) || []; }
  catch (e) { return []; }
}

// À APPELER PAR LE MOTEUR DE JEU À LA FIN DE CHAQUE PARTIE
function enregistrerPartie(p) {
  demo = null;
  var liste = lire();
  if (!liste.some(function (x) { return x.id === p.id; })) {
    liste.push(p);
    try { localStorage.setItem(CLE, JSON.stringify(liste)); }
    catch (e) { el("message").textContent = "Enregistrement impossible."; }
  }
  afficherPartie(p);
  pluie();
}

function tempsMoyen(coups, pseudo) {
  var total = 0, n = 0;
  coups.forEach(function (c) {
    if (c.joueur === pseudo && c.type === "coup") { total += c.temps; n++; }
  });
  return n ? total / n / 1000 : 0;
}

// Départ à 1200, +5 par victoire, -5 par défaite
function calculer(pseudo, liste) {
  var s = { score: 1200, victoires: 0, defaites: 0, courbe: [1200], coups: [] };
  liste.forEach(function (p) {
    if (p.invalide || (p.joueur1 !== pseudo && p.joueur2 !== pseudo)) return;
    if (p.gagnant === pseudo) { s.victoires++; s.score += 5; }
    else { s.defaites++; s.score -= 5; }
    s.courbe.push(s.score);
    s.coups = s.coups.concat(p.coups);
  });
  s.total = s.victoires + s.defaites;
  s.taux = s.total ? Math.round(s.victoires * 100 / s.total) : 0;
  s.temps = tempsMoyen(s.coups, pseudo);
  return s;
}

function onglet(nom) {
  ["resultat", "stats", "replay"].forEach(function (n) {
    el(n).style.display = n === nom ? "block" : "none";
    el("ong-" + n).className = n === nom ? "actif" : "";
  });
}

function batons(pleins, total, classeReste) {
  var h = "";
  for (var i = 0; i < total; i++) {
    h += '<span class="baton ' + (i < pleins ? "" : classeReste) + '"></span>';
  }
  return h;
}

function carte(titre, valeur, detail) {
  return '<div class="carte">' + titre + '<div class="chiffre">' + valeur + "</div>" + detail + "</div>";
}

function afficherStats(pseudo) {
  el("pseudo").value = pseudo;
  var s = calculer(pseudo, lire());
  var style = !s.temps ? "Pas encore de coups" : s.temps < 5 ? "Profil : Éclair" : "Profil : Stratège";
  el("cartes").innerHTML =
    carte("Score", s.score, s.victoires + " victoires, " + s.defaites + " défaites") +
    carte("Taux de victoire", s.taux + " %", batons(Math.round(s.taux / 10), 10, "vide")) +
    carte("Temps moyen de décision", s.temps.toFixed(1) + " s", style);
  el("cartes").innerHTML += "<h2>Trophées</h2>" + trophees(s);
  dessiner(s.courbe);
}

function dessiner(v) {
  var c = el("courbe").getContext("2d");
  c.clearRect(0, 0, 700, 240);
  var min = Math.min.apply(null, v) - 5, max = Math.max.apply(null, v) + 5;
  function x(i) { return 50 + i * 630 / Math.max(v.length - 1, 1); }
  function y(n) { return 220 - (n - min) * 200 / (max - min); }
  c.fillStyle = "#0a1f44";
  c.strokeStyle = "#d6e4fb";
  c.lineWidth = 1;
  [min + 5, max - 5].forEach(function (n) {
    c.fillText(n, 10, y(n) + 4);
    c.beginPath(); c.moveTo(45, y(n)); c.lineTo(690, y(n)); c.stroke();
  });
  c.strokeStyle = "#0d5bd7";
  c.lineWidth = 3;
  c.beginPath();
  v.forEach(function (n, i) { c.lineTo(x(i), y(n)); });
  c.stroke();
  c.fillStyle = "#0d5bd7";
  v.forEach(function (n, i) { c.fillRect(x(i) - 4, y(n) - 4, 8, 8); });
}

function afficherPartie(p) {
  arreter();
  partie = p;
  etape = 0;
  var liste = lire();
  var rang = liste.findIndex(function (x) { return x.id === p.id; });
  var avant = rang < 0 ? liste : liste.slice(0, rang);
  var lignes = [p.joueur1, p.joueur2].map(function (j) {
    var depart = calculer(j, avant).score;
    var diff = p.invalide ? 0 : j === p.gagnant ? 5 : -5;
    var nb = p.coups.filter(function (c) { return c.joueur === j && c.type === "coup"; }).length;
    return "<tr><td>" + texte(j) + "</td><td>" + depart + "</td><td>" + (diff > 0 ? "+" : "") + diff +
      "</td><td>" + (depart + diff) + "</td><td>" + nb + "</td><td>" + tempsMoyen(p.coups, j).toFixed(1) + " s</td></tr>";
  }).join("");
  el("res-contenu").innerHTML =
    '<div class="bandeau">' + (p.invalide ? "Partie invalidée" : "Victoire de " + texte(p.gagnant) + " !") + "</div>" +
    "<table><tr><th>Joueur</th><th>Score initial</th><th>Variation</th><th>Score final</th><th>Coups</th><th>Temps moyen</th></tr>" +
    lignes + "</table>" +
    '<button id="json">Télécharger JSON</button> <button class="clair" id="csv">Télécharger CSV</button>';
  el("json").onclick = function () { telecharger("json"); };
  el("csv").onclick = function () { telecharger("csv"); };
  afficherReplay();
  afficherStats(p.joueur1);
  onglet("resultat");
}

// Replay : une diapositive par coup
function afficherReplay() {
  var plateau = partie.plateau.slice();
  var mode = partie.mode;
  var dernier = null;
  for (var i = 0; i < etape; i++) {
    dernier = partie.coups[i];
    if (dernier.type === "joker") mode = mode === "Mboutman" ? "Donman" : "Mboutman";
    else plateau[dernier.ligne - 1] -= dernier.nombre;
  }
  var phrase = "Plateau de départ";
  if (dernier) {
    var nom = texte(dernier.joueur);
    if (dernier.type === "joker") phrase = nom + " utilise son Joker";
    else if (dernier.type === "auto") phrase = "Temps écoulé pour " + nom + " : 1 bâtonnet retiré (rangée " + dernier.ligne + ")";
    else phrase = nom + " retire " + dernier.nombre + " (rangée " + dernier.ligne + ") en " + (dernier.temps / 1000).toFixed(1) + " s";
  }
  var h = '<div class="bandeau">' + phrase + "</div><p>Coup " + etape + " / " + partie.coups.length +
    " - Mode " + texte(mode) + "</p>";
  plateau.forEach(function (reste, r) {
    var retires = dernier && dernier.ligne === r + 1 ? dernier.nombre : 0;
    h += '<div class="rangee">Rangée ' + (r + 1) + " &nbsp; " + batons(reste, reste + retires, "retire") + "</div>";
  });
  el("rep-contenu").innerHTML = h + '<button class="clair" id="prec">Précédent</button> <button id="suiv">Suivant</button> <button id="auto">' + (minuteur ? "Pause" : "Lecture auto") + "</button>";
  el("auto").onclick = lectureAuto;
  el("prec").onclick = function () { arreter(); if (etape > 0) { etape--; afficherReplay(); } };
  el("suiv").onclick = function () { arreter(); if (etape < partie.coups.length) { etape++; afficherReplay(); } };
}

// Export et import
var CHAMPS = ["id", "mode", "joueur1", "joueur2", "gagnant", "invalide", "plateau", "joueur", "ligne", "nombre", "temps", "type"];

function versCSV(p) {
  var debut = [p.id, p.mode, p.joueur1, p.joueur2, p.gagnant, p.invalide ? 1 : 0, p.plateau.join("|")];
  var lignes = p.coups.map(function (c) {
    return debut.concat([c.joueur, c.ligne, c.nombre, c.temps, c.type]).join(";");
  });
  return [CHAMPS.join(";")].concat(lignes).join("\n");
}

function depuisCSV(contenu) {
  var lignes = contenu.trim().split(/\r?\n/).slice(1).map(function (l) { return l.split(";"); });
  var d = lignes[0];
  return {
    id: d[0], mode: d[1], joueur1: d[2], joueur2: d[3], gagnant: d[4], invalide: d[5] === "1",
    plateau: d[6].split("|").map(Number),
    coups: lignes.map(function (l) {
      return { joueur: l[7], ligne: Number(l[8]), nombre: Number(l[9]), temps: Number(l[10]), type: l[11] };
    })
  };
}

function telecharger(format) {
  var contenu = format === "json" ? JSON.stringify(partie, null, 2) : versCSV(partie);
  var lien = document.createElement("a");
  lien.href = URL.createObjectURL(new Blob([contenu]));
  lien.download = "partie_" + partie.id + "." + format;
  lien.click();
}

// refuse les fichiers abîmés ou modifiés n'importe comment
function estValide(p) {
  if (!p || !p.joueur1 || !p.joueur2 || !p.gagnant || !Array.isArray(p.plateau) || !Array.isArray(p.coups)) return false;
  var reste = p.plateau.slice();
  return reste.every(function (n) { return n > 0 && n <= 50; }) && p.coups.every(function (c) {
    if (c.type === "joker") return true;
    reste[c.ligne - 1] -= c.nombre;
    return c.nombre > 0 && reste[c.ligne - 1] >= 0;
  });
}

el("fichier").onchange = function () {
  var f = this.files[0];
  if (!f) return;
  var lecteur = new FileReader();
  lecteur.onload = function () {
    try {
      var p = f.name.toLowerCase().endsWith(".csv") ? depuisCSV(lecteur.result) : JSON.parse(lecteur.result);
      if (!estValide(p)) throw new Error();
      // on revoit la partie sans changer les scores
      afficherPartie(p);
      onglet("replay");
      el("message").textContent = "";
    } catch (e) {
      el("message").textContent = "Fichier non reconnu : choisis une partie exportée par le jeu.";
    }
  };
  lecteur.readAsText(f);
};

function exemple() {
  function c(joueur, ligne, nombre, temps, type) {
    return { joueur: joueur, ligne: ligne, nombre: nombre, temps: temps, type: type || "coup" };
  }
  demo = ["Player1", "Player1", "Player2", "Player1"].map(function (g, i) {
    return { id: "ex" + i, mode: "Mboutman", joueur1: "Player1", joueur2: "Player2", gagnant: g, plateau: [3, 5, 4],
      coups: [c("Player1", 2, 3, 4200), c("Player2", 1, 2, 7800), c("Player1", 0, 0, 2000, "joker"),
              c("Player2", 3, 1, 15000, "auto"), c("Player1", 3, 3, 3100), c("Player2", 2, 2, 5200), c("Player1", 1, 1, 2400)] };
  });
  afficherPartie(demo[3]);
}

el("exemple").onclick = exemple;
el("voir").onclick = function () { afficherStats(el("pseudo").value.trim()); };
el("ong-resultat").onclick = function () { onglet("resultat"); };
el("ong-stats").onclick = function () { onglet("stats"); };
el("ong-replay").onclick = function () { onglet("replay"); };

var sauvegarde = lire();
if (sauvegarde.length) afficherPartie(sauvegarde[sauvegarde.length - 1]);
onglet("stats");
dessiner([1200]);

// ===== Touche perso =====
var minuteur = null;

// pluie de bâtonnets pour fêter la victoire
function pluie() {
  if (!partie || partie.invalide) return;
  for (var i = 0; i < 45; i++) {
    var b = document.createElement("span");
    b.className = "pluie";
    b.style.left = Math.random() * 98 + "%";
    b.style.animationDelay = Math.random() + "s";
    document.body.appendChild(b);
    setTimeout(function (x) { x.remove(); }, 3200, b);
  }
}

// trophées à débloquer
function trophees(s) {
  var serie = 0, record = 0;
  for (var i = 1; i < s.courbe.length; i++) {
    serie = s.courbe[i] > s.courbe[i - 1] ? serie + 1 : 0;
    record = Math.max(record, serie);
  }
  return [
    ["Premier bâtonnet", s.victoires > 0, "Gagner une partie"],
    ["En feu", record >= 3, "Gagner 3 parties de suite"],
    ["Éclair", s.temps > 0 && s.temps < 5, "Moins de 5 s par coup en moyenne"],
    ["Vétéran", s.total >= 10, "Jouer 10 parties"]
  ].map(function (t) {
    return '<span class="badge ' + (t[1] ? "" : "ferme") + '" title="' + t[2] + '">' + t[0] + "</span>";
  }).join("");
}

function arreter() { clearInterval(minuteur); minuteur = null; }

// revoir la partie toute seule
function lectureAuto() {
  if (minuteur) { arreter(); afficherReplay(); return; }
  if (etape >= partie.coups.length) etape = 0;
  minuteur = setInterval(function () {
    if (etape < partie.coups.length) etape++;
    if (etape >= partie.coups.length) arreter();
    afficherReplay();
  }, 1300);
  afficherReplay();
}

// la ligne cliquée reste sombre
document.addEventListener("click", function (e) {
  var ligne = e.target.closest("tr, .rangee");
  if (ligne) ligne.classList.toggle("choisi");
});

el("ong-resultat").addEventListener("click", pluie);
el("exemple").addEventListener("click", function () { onglet("resultat"); pluie(); });
onglet("stats");
