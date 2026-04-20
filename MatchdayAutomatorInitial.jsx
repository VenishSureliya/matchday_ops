/**
 * Matchday Automator Script for Photoshop
 * 
 * Automatically updates text, places logos, and auto-centers the 
 * Match Info block based on specific layer names.
 */

//@target photoshop

// Add a simple JSON polyfill if the environment lacks it (some older PS versions)
if (typeof JSON !== "object") {
    JSON = {};
}
(function () {
    "use strict";
    var rx_one = /^[\],:{}\s]*$/,
        rx_two = /\\(?:["\\\/bfnrt]|u[0-9a-fA-F]{4})/g,
        rx_three = /"[^"\\\n\r]*"|true|false|null|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?/g,
        rx_four = /(?:^|:|,)(?:\s*\[)+/g,
        rx_escapable = /[\\"\u0000-\u001f\u007f-\u009f\u00ad\u0600-\u0604\u070f\u17b4\u17b5\u200c-\u200f\u2028-\u202f\u2060-\u206f\ufeff\ufff0-\uffff]/g,
        rx_dangerous = /[\u0000\u00ad\u0600-\u0604\u070f\u17b4\u17b5\u200c-\u200f\u2028-\u202f\u2060-\u206f\ufeff\ufff0-\uffff]/g;

    function f(n) { return n < 10 ? "0" + n : n; }
    function this_value() { return this.valueOf(); }

    if (typeof JSON.stringify !== "function") {
        JSON.stringify = function (value, replacer, space) {
            // Simplified stringify for basic objects
            var str = "{";
            var keys = [];
            for (var k in value) {
                if (value.hasOwnProperty(k)) keys.push(k);
            }
            for (var i = 0; i < keys.length; i++) {
                var k = keys[i];
                var v = value[k];
                str += '"' + k + '":';
                if (typeof v === "string") str += '"' + v.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
                else if (typeof v === "number" || typeof v === "boolean") str += v;
                else if (v === null) str += "null";
                else str += '""';
                if (i < keys.length - 1) str += ",";
            }
            str += "}";
            return str;
        };
    }
    if (typeof JSON.parse !== "function") {
        JSON.parse = function (text) {
            return eval("(" + text + ")");
        };
    }
}());


// --- CONFIGURATION ---
var DATA_FILE_NAME = "matchday_data.json";
var SPACING = 20; // PX gap between elements

var ALIGN_SEQUENCE = [
    "Text_Date",
    "Group_Time",
    "Group_SeparatorLogo",
    "Text_Venue"
];

// Default Data Model
var defaultData = {
    opponentLogo: "",
    ourTeamLogoType: "EBFC",
    isHomeTeam: true,
    matchDate: "WEDNESDAY 25 MAR",
    matchTime: "14:30",
    matchVenue: "EAST BENGAL GROUND",
    subs: "PLAYER A | PLAYER B | PLAYER C",
    lineups: [],
    tournament: "ISL"
};
for (var i = 1; i <= 11; i++) {
    defaultData.lineups.push({ num: i.toString(), name: "PLAYER " + i, isCaptain: false, isGK: (i === 1) });
}

function getScriptFolderPath() {
    try {
        if (app.activeDocument) {
            return app.activeDocument.path.fsName;
        }
    } catch (e) { }
    return Folder.myDocuments.fsName;
}

function loadData() {
    var file = new File(getScriptFolderPath() + "/" + DATA_FILE_NAME);
    if (!file.exists) return defaultData;
    try {
        file.open('r');
        var str = file.read();
        file.close();
        var data = JSON.parse(str);
        if (!data.lineups || data.lineups.length !== 11) data.lineups = defaultData.lineups;
        if (!data.tournament) data.tournament = defaultData.tournament;
        if (!data.ourTeamLogoType) data.ourTeamLogoType = defaultData.ourTeamLogoType;
        if (data.opponentLogo === undefined) data.opponentLogo = defaultData.opponentLogo;
        return data;
    } catch (e) {
        return defaultData;
    }
}

function saveData(data) {
    var file = new File(getScriptFolderPath() + "/" + DATA_FILE_NAME);
    file.open('w');
    file.write(JSON.stringify(data));
    file.close();
}

// --- UTILITIES ---

function findLayersByName(doc, targetName) {
    var results = [];
    var searchLayers = function (layers) {
        for (var i = 0; i < layers.length; i++) {
            var layer = layers[i];
            if (layer.name.toLowerCase() === targetName.toLowerCase()) {
                results.push(layer);
            }
            if (layer.typename === "LayerSet") {
                searchLayers(layer.layers);
            }
        }
    };
    searchLayers(doc.layers);
    return results;
}

function updatePatchVisibility(doc, patchLayerName, isVisible) {
    var patches = findLayersByName(doc, patchLayerName);
    for (var i = 0; i < patches.length; i++) {
        patches[i].visible = isVisible;
    }
}

function positionPatches(doc, patchLayerName, targetNameLayerName) {
    var patches = findLayersByName(doc, patchLayerName);
    var nameLayers = findLayersByName(doc, targetNameLayerName);

    for (var i = 0; i < Math.min(patches.length, nameLayers.length); i++) {
        var patch = patches[i];
        var nameLayer = nameLayers[i];

        var nameBounds = nameLayer.bounds;
        var nameRight = nameBounds[2].value;
        var nameCenterY = (nameBounds[3].value + nameBounds[1].value) / 2;

        var patchBounds = patch.bounds;
        var patchLeft = patchBounds[0].value;
        var patchCenterY = (patchBounds[3].value + patchBounds[1].value) / 2;

        var targetX = nameRight + 20;
        var targetY = nameCenterY;

        var deltaX = targetX - patchLeft;
        var deltaY = targetY - patchCenterY;

        patch.translate(deltaX, deltaY);
        patch.visible = true;
    }
}

function updateTextLayers(doc, layerName, newText) {
    var textLayers = findLayersByName(doc, layerName);
    for (var i = 0; i < textLayers.length; i++) {
        if (textLayers[i].kind === LayerKind.TEXT) {
            textLayers[i].textItem.contents = newText;
        }
    }
}

function getBoundsWidth(bounds) {
    return bounds[2].value - bounds[0].value;
}
function getBoundsCenter(bounds) {
    var cx = (bounds[2].value + bounds[0].value) / 2;
    var cy = (bounds[3].value + bounds[1].value) / 2;
    return { x: cx, y: cy };
}

function setShapeColor(hexStr) {
    var r = parseInt(hexStr.substring(0, 2), 16);
    var g = parseInt(hexStr.substring(2, 4), 16);
    var b = parseInt(hexStr.substring(4, 6), 16);

    try {
        var idsetd = charIDToTypeID("setd");
        var descTarget = new ActionDescriptor();
        var idnull = charIDToTypeID("null");
        var refTarget = new ActionReference();
        var idcontentLayer = stringIDToTypeID("contentLayer");
        var idOrdn = charIDToTypeID("Ordn");
        var idTrgt = charIDToTypeID("Trgt");
        refTarget.putEnumerated(idcontentLayer, idOrdn, idTrgt);
        descTarget.putReference(idnull, refTarget);
        var idT = charIDToTypeID("T   ");
        var descColor = new ActionDescriptor();
        var idClr = charIDToTypeID("Clr ");
        var descRGB = new ActionDescriptor();
        var idRd = charIDToTypeID("Rd  ");
        descRGB.putDouble(idRd, r);
        var idGrn = charIDToTypeID("Grn ");
        descRGB.putDouble(idGrn, g);
        var idBl = charIDToTypeID("Bl  ");
        descRGB.putDouble(idBl, b);
        var idRGBC = stringIDToTypeID("RGBColor");
        descColor.putObject(idClr, idRGBC, descRGB);
        var idsolidColorLayer = stringIDToTypeID("solidColorLayer");
        descTarget.putObject(idT, idsolidColorLayer, descColor);
        executeAction(idsetd, descTarget, DialogModes.NO);
    } catch (e) { }
}

function placeAndScaleLogo(doc, boxLayer, imagePath, isHome, paddingAmount) {
    if (paddingAmount === undefined) paddingAmount = 10;

    var file = new File(imagePath);
    if (!file.exists) return;

    doc.activeLayer = boxLayer;

    // Check if we already placed a logo for this box before and remove it
    var placedLogoName = boxLayer.name + "_PLACED";
    try {
        var existingPlaced = boxLayer.parent.layers.getByName(placedLogoName);
        existingPlaced.remove();
    } catch (e) { }

    // Place File as Smart Object
    var idPlc = charIDToTypeID("Plc ");
    var desc = new ActionDescriptor();
    desc.putPath(charIDToTypeID("null"), file);
    desc.putEnumerated(charIDToTypeID("FTcs"), charIDToTypeID("QCSt"), charIDToTypeID("Qcsa"));
    executeAction(idPlc, desc, DialogModes.NO);

    var newLogo = doc.activeLayer;
    newLogo.name = placedLogoName;
    newLogo.move(boxLayer, ElementPlacement.PLACEBEFORE);

    // Calculate scaling with dynamic padding
    var boxBounds = boxLayer.bounds;
    var boxW = boxBounds[2].value - boxBounds[0].value - (paddingAmount * 2);
    var boxH = boxBounds[3].value - boxBounds[1].value - (paddingAmount * 2);

    var logoBounds = newLogo.bounds;
    var logoW = logoBounds[2].value - logoBounds[0].value;
    var logoH = logoBounds[3].value - logoBounds[1].value;

    var scaleW = (boxW / logoW) * 100;
    var scaleH = (boxH / logoH) * 100;
    var scaleRatio = Math.min(scaleW, scaleH);

    // Do not upscale if logo is smaller than max area (optional, but requested padding implies scaling to fit)
    newLogo.resize(scaleRatio, scaleRatio, AnchorPosition.MIDDLECENTER);

    // Center logo over box
    logoBounds = newLogo.bounds; // updated
    var lcx = (logoBounds[2].value + logoBounds[0].value) / 2;
    var lcy = (logoBounds[3].value + logoBounds[1].value) / 2;
    var bcx = (boxBounds[2].value + boxBounds[0].value) / 2;
    var bcy = (boxBounds[3].value + boxBounds[1].value) / 2;

    newLogo.translate(bcx - lcx, bcy - lcy);

    // Hide the placeholder box so it doesn't block the ColorBlock layer sitting behind it
    boxLayer.visible = false;
}

function alignHorizontalBlock(doc) {
    var dates = findLayersByName(doc, "Text_Date");

    for (var i = 0; i < dates.length; i++) {
        var parentGroup = dates[i].parent;
        var blockElements = [];

        // Check for elements in order, and assemble only the ones present in this artboard
        for (var j = 0; j < ALIGN_SEQUENCE.length; j++) {
            var elName = ALIGN_SEQUENCE[j];
            try {
                var layer = parentGroup.layers.getByName(elName);
                blockElements.push(layer);
            } catch (e) {
                // This gracefully skips missing elements
            }
        }

        if (blockElements.length < 2) continue; // Nothing to align

        // Calculate Total Width of visible block
        var totalWidth = 0;
        var elementWidths = [];
        for (var k = 0; k < blockElements.length; k++) {
            var w = getBoundsWidth(blockElements[k].bounds);
            elementWidths.push(w);
            totalWidth += w;
        }
        totalWidth += (blockElements.length - 1) * SPACING;

        // Find the visual center using the static/core elements (Time, Separator+Logo)
        var coreBounds = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
        var coreElements = ["Group_Time", "Group_SeparatorLogo"];
        for (var cd = 0; cd < coreElements.length; cd++) {
            try {
                var cL = parentGroup.layers.getByName(coreElements[cd]);
                if (cL.bounds[0].value < coreBounds.left) coreBounds.left = cL.bounds[0].value;
                if (cL.bounds[2].value > coreBounds.right) coreBounds.right = cL.bounds[2].value;
                if (cL.bounds[1].value < coreBounds.top) coreBounds.top = cL.bounds[1].value;
                if (cL.bounds[3].value > coreBounds.bottom) coreBounds.bottom = cL.bounds[3].value;
            } catch (e) { }
        }

        var blockCenterX;
        var blockCenterY;
        if (coreBounds.left !== Infinity) {
            blockCenterX = (coreBounds.left + coreBounds.right) / 2;
            blockCenterY = (coreBounds.top + coreBounds.bottom) / 2;
        } else {
            blockCenterX = doc.width.value / 2; // Last resort fallback
            blockCenterY = doc.height.value / 2;
        }

        // Starting X position
        var startX = blockCenterX - (totalWidth / 2);
        var currentX = startX;

        // Translate each element to its new perfectly spaced and centered position
        for (var n = 0; n < blockElements.length; n++) {
            var el = blockElements[n];
            var currentElStartX = el.bounds[0].value;
            var currentElCenterY = (el.bounds[1].value + el.bounds[3].value) / 2;

            var deltaX = currentX - currentElStartX;
            var deltaY = 0;
            if (coreBounds.top !== Infinity) {
                deltaY = blockCenterY - currentElCenterY;
            }

            el.translate(deltaX, deltaY);
            currentX += elementWidths[n] + SPACING;
        }
    }
}

// --- MAIN PROCESS ---

function processDocument(data) {
    if (!app.documents.length) {
        alert("Please open a PSD document first.");
        return;
    }
    var doc = app.activeDocument;

    // Update Text Details
    updateTextLayers(doc, "Text_Date", data.matchDate);
    updateTextLayers(doc, "Text_Time", data.matchTime);
    updateTextLayers(doc, "Text_Venue", data.matchVenue);
    updateTextLayers(doc, "Text_Subs", data.subs);

    // Update Lineup
    var captainIndex = -1;
    var gkIndex = -1;
    for (var i = 0; i < 11; i++) {
        var numLayer = "Lineup_Num_" + (i + 1);
        var nameLayer = "Lineup_Name_" + (i + 1);
        updateTextLayers(doc, numLayer, data.lineups[i].num);
        updateTextLayers(doc, nameLayer, data.lineups[i].name);
        if (data.lineups[i].isCaptain) captainIndex = i;
        if (data.lineups[i].isGK) gkIndex = i;
    }

    if (captainIndex >= 0) {
        positionPatches(doc, "Patch_Captain", "Lineup_Name_" + (captainIndex + 1));
    } else {
        updatePatchVisibility(doc, "Patch_Captain", false);
    }

    if (gkIndex >= 0) {
        positionPatches(doc, "Patch_GK", "Lineup_Name_" + (gkIndex + 1));
    } else {
        updatePatchVisibility(doc, "Patch_GK", false);
    }

    // Toggle Scorers visibility based on Home/Away
    updatePatchVisibility(doc, "Scorers_Home", data.isHomeTeam);
    updatePatchVisibility(doc, "Scorers_Away", !data.isHomeTeam);

    // Update Tournament Logo and Text
    var tournaments = ["Under 14", "Under 16", "Under 18", "CWFL", "ISL"];
    for (var t = 0; t < tournaments.length; t++) {
        var tName = tournaments[t];
        var isSelected = (tName === data.tournament);
        updatePatchVisibility(doc, "Tournament_" + tName, isSelected);
        updatePatchVisibility(doc, "Logo_" + tName, isSelected);
        updatePatchVisibility(doc, "Comp_" + tName, isSelected);
    }

    var tourneyFullNames = {
        "Under 14": "AIFF SUB JUNIOR LEAGUE 2025-26",
        "Under 16": "AIFF JUNIOR LEAGUE 2025-26",
        "Under 18": "AIFF ELITE LEAGUE 2025-26",
        "CWFL": "CWFL 2026",
        "ISL": "ISL 2025-26"
    };
    var tFullName = tourneyFullNames[data.tournament] || data.tournament;
    updateTextLayers(doc, "Text_Tournament", tFullName);

    // Place Tournament Logo from File path if Placeholder Box exists
    var tourneyLogoPaths = {
        "Under 14": "D:\\\\VENISH\\\\LOGOS\\\\U14.png",
        "Under 16": "D:\\\\VENISH\\\\LOGOS\\\\U16.png",
        "Under 18": "D:\\\\VENISH\\\\LOGOS\\\\U18.png",
        "CWFL": "D:\\\\VENISH\\\\LOGOS\\\\Kanyashree Cup.png",
        "ISL": "D:\\\\VENISH\\\\LOGOS\\\\ISL Logo - White AI.ai"
    };
    var tBoxes = findLayersByName(doc, "Box_TournamentLogo");
    for (var tb = 0; tb < tBoxes.length; tb++) {
        var tPath = tourneyLogoPaths[data.tournament];
        if (tPath) placeAndScaleLogo(doc, tBoxes[tb], tPath, false, 0);
    }

    var tBoxesSpecial = findLayersByName(doc, "Box_TournamentLogo_SPECIAL");
    for (var tbs = 0; tbs < tBoxesSpecial.length; tbs++) {
        var tPathSpecial = tourneyLogoPaths[data.tournament];
        if (tPathSpecial) placeAndScaleLogo(doc, tBoxesSpecial[tbs], tPathSpecial, false, 5);
    }

    // Set Team Colors using native Shape Layer or Solid Color layer filling
    var homeHex = data.isHomeTeam ? "f9a21b" : "ffffff";
    var awayHex = data.isHomeTeam ? "ffffff" : "f9a21b";

    var colorHomeLayers = findLayersByName(doc, "ColorBlock_Home");
    for (var c1 = 0; c1 < colorHomeLayers.length; c1++) {
        doc.activeLayer = colorHomeLayers[c1];
        setShapeColor(homeHex);
    }

    var colorAwayLayers = findLayersByName(doc, "ColorBlock_Away");
    for (var c2 = 0; c2 < colorAwayLayers.length; c2++) {
        doc.activeLayer = colorAwayLayers[c2];
        setShapeColor(awayHex);
    }

    var ebfcPath = "D:\\\\VENISH\\\\LOGOS\\\\East_Bengal_FC_logo.svg.png";
    var emamiPath = "D:\\\\VENISH\\\\LOGOS\\\\Emami eb logo.png";
    var ourLogoFile = data.ourTeamLogoType === "EBFC" ? ebfcPath : emamiPath;
    var oppLogoFile = data.opponentLogo;

    var actualHomeLogo = data.isHomeTeam ? ourLogoFile : oppLogoFile;
    var actualAwayLogo = data.isHomeTeam ? oppLogoFile : ourLogoFile;

    // Update Logos (Standard padding: 10px)
    var homeBoxes = findLayersByName(doc, "Box_HomeLogo");
    for (var h = 0; h < homeBoxes.length; h++) {
        if (actualHomeLogo) placeAndScaleLogo(doc, homeBoxes[h], actualHomeLogo, true, 10);
    }

    var awayBoxes = findLayersByName(doc, "Box_AwayLogo");
    for (var a = 0; a < awayBoxes.length; a++) {
        if (actualAwayLogo) placeAndScaleLogo(doc, awayBoxes[a], actualAwayLogo, false, 10);
    }

    // Update Lineup Specific Logos (Padding: 20px)
    var homeBoxesLineup = findLayersByName(doc, "Box_HomeLogo_Lineup");
    for (var hl = 0; hl < homeBoxesLineup.length; hl++) {
        if (actualHomeLogo) placeAndScaleLogo(doc, homeBoxesLineup[hl], actualHomeLogo, true, 20);
    }

    var awayBoxesLineup = findLayersByName(doc, "Box_AwayLogo_Lineup");
    for (var al = 0; al < awayBoxesLineup.length; al++) {
        if (actualAwayLogo) placeAndScaleLogo(doc, awayBoxesLineup[al], actualAwayLogo, false, 20);
    }

    // Align all info elements horizontally and perfectly center them globally
    alignHorizontalBlock(doc);

    alert("Matchday Details Updated Successfully!");
}


// --- UI CREATION ---

function buildUI(data) {
    var win = new Window("dialog", "Matchday Generator", undefined, { resizeable: false });
    win.alignChildren = ["fill", "fill"];

    var tpanel = win.add("tabbedpanel");

    // TAB 1: Match Details
    var tabMatch = tpanel.add("tab", undefined, "Match Details");
    tabMatch.margins = 15;
    tabMatch.alignChildren = "fill";

    var mainPanel = tabMatch.add("panel", undefined, "Logos");
    mainPanel.alignChildren = "fill";
    mainPanel.margins = 15;

    var gOurTeam = mainPanel.add("group");
    gOurTeam.add("statictext", [0, 0, 80, 20], "Our Logo:");
    var rEBFC = gOurTeam.add("radiobutton", undefined, "EBFC");
    var rEmami = gOurTeam.add("radiobutton", undefined, "Emami EBFC");
    if (data.ourTeamLogoType === "Emami EBFC") {
        rEmami.value = true;
    } else {
        rEBFC.value = true;
    }

    var gOpponent = mainPanel.add("group");
    gOpponent.add("statictext", [0, 0, 80, 20], "Opponent:");
    var tOpponent = gOpponent.add("edittext", [0, 0, 250, 20], data.opponentLogo);
    var bOpponent = gOpponent.add("button", undefined, "Browse");
    bOpponent.onClick = function () {
        var f = File.openDialog("Select Opponent Logo");
        if (f) tOpponent.text = f.fsName;
    };

    var infoPanel = tabMatch.add("panel", undefined, "Match Info");
    infoPanel.alignChildren = "fill";
    infoPanel.margins = 15;

    var gTourney = infoPanel.add("group");
    gTourney.add("statictext", [0, 0, 80, 20], "Tournament:");
    var tourneyOptions = ["Under 14", "Under 16", "Under 18", "CWFL", "ISL"];
    var dTourney = gTourney.add("dropdownlist", [0, 0, 250, 20], tourneyOptions);
    var tourneyIdx = 4; // default to ISL
    for(var o = 0; o < tourneyOptions.length; o++) {
        if (data.tournament === tourneyOptions[o]) tourneyIdx = o;
    }
    dTourney.selection = tourneyIdx;

    var gDate = infoPanel.add("group");
    gDate.add("statictext", [0, 0, 80, 20], "Date:");
    var tDate = gDate.add("edittext", [0, 0, 250, 20], data.matchDate);

    var gTime = infoPanel.add("group");
    gTime.add("statictext", [0, 0, 80, 20], "Time:");
    var tTime = gTime.add("edittext", [0, 0, 250, 20], data.matchTime);

    var gVenue = infoPanel.add("group");
    gVenue.add("statictext", [0, 0, 80, 20], "Venue:");
    var tVenue = gVenue.add("edittext", [0, 0, 250, 20], data.matchVenue);

    var gWeAre = infoPanel.add("group");
    gWeAre.add("statictext", [0, 0, 80, 20], "We are:");
    var rHome = gWeAre.add("radiobutton", undefined, "Home");
    var rAway = gWeAre.add("radiobutton", undefined, "Away");
    if (data.isHomeTeam !== false) {
        rHome.value = true;
    } else {
        rAway.value = true;
    }


    // TAB 2: Lineups
    var tabLineup = tpanel.add("tab", undefined, "Lineups & Subs");
    tabLineup.margins = 15;
    tabLineup.alignChildren = "fill";

    var lineupPanel = tabLineup.add("panel", undefined, "Starting XI");
    lineupPanel.alignChildren = "left";
    lineupPanel.margins = 10;

    var hLine = lineupPanel.add("group");
    hLine.add("statictext", [0, 0, 25, 20], "");
    hLine.add("statictext", [0, 0, 40, 20], "Num");
    hLine.add("statictext", [0, 0, 240, 20], "Name");
    hLine.add("statictext", [0, 0, 30, 20], "C");
    hLine.add("statictext", [0, 0, 30, 20], "GK");

    var lineupInputs = [];
    for (var i = 0; i < 11; i++) {
        var gLine = lineupPanel.add("group");
        gLine.add("statictext", [0, 0, 25, 20], (i + 1) + ".");
        var numIn = gLine.add("edittext", [0, 0, 40, 20], data.lineups[i].num);
        var nameIn = gLine.add("edittext", [0, 0, 240, 20], data.lineups[i].name);

        var cChk = gLine.add("checkbox", [0, 0, 30, 20], "");
        cChk.value = data.lineups[i].isCaptain || false;
        cChk.onClick = function () {
            if (this.value) {
                for (var j = 0; j < 11; j++) {
                    if (lineupInputs[j] && lineupInputs[j].cChk !== this) lineupInputs[j].cChk.value = false;
                }
            }
        };

        var gkChk = gLine.add("checkbox", [0, 0, 30, 20], "");
        gkChk.value = data.lineups[i].isGK || false;
        gkChk.onClick = function () {
            if (this.value) {
                for (var j = 0; j < 11; j++) {
                    if (lineupInputs[j] && lineupInputs[j].gkChk !== this) lineupInputs[j].gkChk.value = false;
                }
            }
        };

        lineupInputs.push({ num: numIn, name: nameIn, cChk: cChk, gkChk: gkChk });
    }

    var subsPanel = tabLineup.add("panel", undefined, "Substitutes");
    subsPanel.alignChildren = "fill";
    var tSubs = subsPanel.add("edittext", [0, 0, 380, 80], data.subs, { multiline: true });

    var waPanel = tabLineup.add("panel", undefined, "Quick Paste (WhatsApp)");
    waPanel.alignChildren = "fill";
    var waGroup = waPanel.add("group");
    waGroup.alignChildren = "top";
    var tWA = waGroup.add("edittext", [0, 0, 300, 80], "", { multiline: true });
    var btnWA = waGroup.add("button", undefined, "Parse");
    btnWA.size = [80, 80];
    
    btnWA.onClick = function () {
        var text = tWA.text;
        var lines = text.split('\n');
        var pIndex = 0;
        var inSubs = false;
        var subList = [];

        for (var i = 0; i < lines.length; i++) {
            // Trim carriage returns and spaces
            var line = lines[i].replace(/^[\s\r]+|[\s\r]+$/g, '');
            if (!line) continue;

            if (line.toLowerCase() === "subs" || line.toLowerCase() === "substitutes") {
                inSubs = true;
                continue;
            }

            if (!inSubs) {
                var match = line.match(/^(\d+)[\.\-\s]+(.+)$/);
                if (match && pIndex < 11) {
                    lineupInputs[pIndex].num.text = match[1];
                    lineupInputs[pIndex].name.text = match[2];
                    pIndex++;
                } else if (pIndex < 11) {
                    lineupInputs[pIndex].num.text = "";
                    lineupInputs[pIndex].name.text = line;
                    pIndex++;
                }
            } else {
                subList.push(line);
            }
        }

        if (subList.length > 0) {
            var allSubs = [];
            for (var k = 0; k < subList.length; k++) {
                var parts = subList[k].split('|');
                for (var j = 0; j < parts.length; j++) {
                    var n = parts[j].replace(/^[\s\r]+|[\s\r]+$/g, '');
                    if (n) allSubs.push(n);
                }
            }

            var finalSubs = "";
            if (allSubs.length <= 3) {
                finalSubs = allSubs.join(" | ");
            } else {
                var firstLine = allSubs.slice(0, 3).join(" | ");
                var secondLine = allSubs.slice(3).join(" | ");
                finalSubs = firstLine + "\r" + secondLine;
            }
            
            tSubs.text = finalSubs;
        }
        tWA.text = ""; // Clear after parse
    };


    // Action Buttons
    var btnGroup = win.add("group");
    btnGroup.alignment = "right";

    var btnCancel = btnGroup.add("button", undefined, "Cancel");
    var btnRun = btnGroup.add("button", undefined, "Update PSD", { name: "ok" });

    btnCancel.onClick = function () {
        win.close();
    };

    btnRun.onClick = function () {
        // Collect Data
        data.ourTeamLogoType = rEBFC.value ? "EBFC" : "Emami EBFC";
        data.opponentLogo = tOpponent.text;
        data.isHomeTeam = rHome.value;
        data.tournament = dTourney.selection ? dTourney.selection.text : "ISL";
        data.matchDate = tDate.text;
        data.matchTime = tTime.text;
        data.matchVenue = tVenue.text;
        data.subs = tSubs.text;

        for (var i = 0; i < 11; i++) {
            data.lineups[i].num = lineupInputs[i].num.text;
            data.lineups[i].name = lineupInputs[i].name.text;
            data.lineups[i].isCaptain = lineupInputs[i].cChk.value;
            data.lineups[i].isGK = lineupInputs[i].gkChk.value;
        }

        // Save and run
        saveData(data);
        win.close();

        app.activeDocument.suspendHistory("Automate Matchday", "processDocument(data)");
    };

    win.show();
}

try {
    var sessionData = loadData();
    buildUI(sessionData);
} catch (e) {
    alert("Error: " + e.message + "\nLine: " + e.line);
}
