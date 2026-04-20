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
        JSON.stringify = function (value) {
            var t = typeof (value);
            if (t != "object" || value === null) {
                if (t == "string") value = '"' + value.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
                return String(value);
            } else {
                var n, v, json = [], arr = (value && value.constructor == Array);
                for (n in value) {
                    if (value.hasOwnProperty(n)) {
                        v = value[n];
                        var vt = typeof(v);
                        if (vt == "string") v = '"' + v.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
                        else if (vt == "object" && v !== null) v = JSON.stringify(v);
                        json.push((arr ? "" : '"' + n + '":') + String(v));
                    }
                }
                return (arr ? "[" : "{") + String(json) + (arr ? "]" : "}");
            }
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
    tournament: "ISL",
    pathEBFC: "D:\\\\VENISH\\\\LOGOS\\\\East_Bengal_FC_logo.svg.png",
    pathEmami: "D:\\\\VENISH\\\\LOGOS\\\\Emami eb logo.png"
};
defaultData.tournaments = [
    { name: "Under 14", text: "AIFF SUB JUNIOR LEAGUE 2025-26", logoPath: "D:\\\\VENISH\\\\LOGOS\\\\U14.png" },
    { name: "Under 16", text: "AIFF JUNIOR LEAGUE 2025-26", logoPath: "D:\\\\VENISH\\\\LOGOS\\\\U16.png" },
    { name: "Under 18", text: "AIFF ELITE LEAGUE 2025-26", logoPath: "D:\\\\VENISH\\\\LOGOS\\\\U18.png" },
    { name: "CWFL", text: "CWFL 2026", logoPath: "D:\\\\VENISH\\\\LOGOS\\\\Kanyashree Cup.png" },
    { name: "ISL", text: "ISL 2025-26", logoPath: "D:\\\\VENISH\\\\LOGOS\\\\ISL Logo - White AI.ai" }
];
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
        if (!data.pathEBFC) data.pathEBFC = defaultData.pathEBFC;
        if (!data.pathEmami) data.pathEmami = defaultData.pathEmami;
        
        if (!data.tournaments) {
            data.tournaments = [
                { name: "Under 14", text: "AIFF SUB JUNIOR LEAGUE 2025-26", logoPath: data.pathU14 || defaultData.tournaments[0].logoPath },
                { name: "Under 16", text: "AIFF JUNIOR LEAGUE 2025-26", logoPath: data.pathU16 || defaultData.tournaments[1].logoPath },
                { name: "Under 18", text: "AIFF ELITE LEAGUE 2025-26", logoPath: data.pathU18 || defaultData.tournaments[2].logoPath },
                { name: "CWFL", text: "CWFL 2026", logoPath: data.pathCWFL || defaultData.tournaments[3].logoPath },
                { name: "ISL", text: "ISL 2025-26", logoPath: data.pathISL || defaultData.tournaments[4].logoPath }
            ];
            delete data.pathU14; delete data.pathU16; delete data.pathU18; delete data.pathCWFL; delete data.pathISL;
        }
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

var currentLayerCache = null;

function buildLayerCache(doc) {
    var cache = {};
    var searchLayers = function (layers) {
        for (var i = 0; i < layers.length; i++) {
            var layer = layers[i];
            var name = layer.name.toLowerCase();
            if (!cache[name]) {
                cache[name] = [];
            }
            cache[name].push(layer);
            
            if (layer.typename === "LayerSet") {
                searchLayers(layer.layers);
            }
        }
    };
    searchLayers(doc.layers);
    return cache;
}

function findLayersByName(doc, targetName) {
    if (currentLayerCache) {
        var name = targetName.toLowerCase();
        return currentLayerCache[name] || [];
    }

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
            // Avoid triggering Photoshop's text engine if the contents are identical
            if (textLayers[i].textItem.contents !== newText) {
                textLayers[i].textItem.contents = newText;
            }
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

function placeAndScaleLogo(doc, boxLayer, imagePath, oldImagePath, paddingAmount) {
    if (paddingAmount === undefined) paddingAmount = 10;

    var file = new File(imagePath);
    if (!file.exists) return;

    var placedLogoName = boxLayer.name + "_PLACED";
    var existingPlaced = null;
    
    try {
        existingPlaced = boxLayer.parent.layers.getByName(placedLogoName);
    } catch (e) { }

    if (existingPlaced && imagePath === oldImagePath) {
        boxLayer.visible = false;
        return; // Logo hasn't changed, skip heavy placement/resizing tasks!
    }

    var newLogo = null;

    if (existingPlaced) {
        // Reuse existing Smart Object by replacing contents
        doc.activeLayer = existingPlaced;
        try {
            var idplacedLayerReplaceContents = stringIDToTypeID("placedLayerReplaceContents");
            var descReplace = new ActionDescriptor();
            descReplace.putPath(charIDToTypeID("null"), file);
            executeAction(idplacedLayerReplaceContents, descReplace, DialogModes.NO);
            newLogo = existingPlaced;
        } catch (e) {
            // Fallback if replace fails for some reason
            existingPlaced.remove();
            existingPlaced = null;
        }
    }
    
    if (!existingPlaced) {
        // Place new Smart Object if it didn't exist or replace failed
        doc.activeLayer = boxLayer;
        var idPlc = charIDToTypeID("Plc ");
        var desc = new ActionDescriptor();
        desc.putPath(charIDToTypeID("null"), file);
        desc.putEnumerated(charIDToTypeID("FTcs"), charIDToTypeID("QCSt"), charIDToTypeID("Qcsa"));
        executeAction(idPlc, desc, DialogModes.NO);

        newLogo = doc.activeLayer;
        newLogo.name = placedLogoName;
        newLogo.move(boxLayer, ElementPlacement.PLACEBEFORE);
    }

    // Now calculate scaling with dynamic padding
    // For reused Smart Objects, logoBounds returns the current transformed size
    // and resize() applies a relative change, which mathematically perfectly 
    // aligns the new content to the box!
    var boxBounds = boxLayer.bounds;
    var boxW = boxBounds[2].value - boxBounds[0].value - (paddingAmount * 2);
    var boxH = boxBounds[3].value - boxBounds[1].value - (paddingAmount * 2);

    var logoBounds = newLogo.bounds;
    var logoW = logoBounds[2].value - logoBounds[0].value;
    var logoH = logoBounds[3].value - logoBounds[1].value;

    var scaleW = (boxW / logoW) * 100;
    var scaleH = (boxH / logoH) * 100;
    var scaleRatio = Math.min(scaleW, scaleH);

    newLogo.resize(scaleRatio, scaleRatio, AnchorPosition.MIDDLECENTER);

    // Center logo over box
    logoBounds = newLogo.bounds; // updated after resize
    var lcx = (logoBounds[2].value + logoBounds[0].value) / 2;
    var lcy = (logoBounds[3].value + logoBounds[1].value) / 2;
    var bcx = (boxBounds[2].value + boxBounds[0].value) / 2;
    var bcy = (boxBounds[3].value + boxBounds[1].value) / 2;

    newLogo.translate(bcx - lcx, bcy - lcy);
    
    // Hide the placeholder box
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

function processDocument(data, oldData) {
    if (!app.documents.length) {
        alert("Please open a PSD document first.");
        return;
    }
    var doc = app.activeDocument;

    // Build the layer cache once, drastically improving search speed
    currentLayerCache = buildLayerCache(doc);

    try {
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
    var tFullName = data.tournament;
    var tPath = null;
    var oldTourneyPath = null;
    
    for (var t = 0; t < data.tournaments.length; t++) {
        var tObj = data.tournaments[t];
        var isSelected = (tObj.name === data.tournament);
        
        updatePatchVisibility(doc, "Tournament_" + tObj.name, isSelected);
        updatePatchVisibility(doc, "Logo_" + tObj.name, isSelected);
        updatePatchVisibility(doc, "Comp_" + tObj.name, isSelected);
        
        if (isSelected) {
            tFullName = tObj.text;
            tPath = tObj.logoPath;
        }
    }
    
    if (oldData && oldData.tournaments) {
        for (var ot = 0; ot < oldData.tournaments.length; ot++) {
            if (oldData.tournaments[ot].name === oldData.tournament) {
                oldTourneyPath = oldData.tournaments[ot].logoPath;
                break;
            }
        }
    }
    
    updateTextLayers(doc, "Text_Tournament", tFullName);

    var tBoxes = findLayersByName(doc, "Box_TournamentLogo");
    for (var tb = 0; tb < tBoxes.length; tb++) {
        if (tPath) placeAndScaleLogo(doc, tBoxes[tb], tPath, oldTourneyPath, 0);
    }

    var tBoxesSpecial = findLayersByName(doc, "Box_TournamentLogo_SPECIAL");
    for (var tbs = 0; tbs < tBoxesSpecial.length; tbs++) {
        if (tPath) placeAndScaleLogo(doc, tBoxesSpecial[tbs], tPath, oldTourneyPath, 5);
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

    var ebfcPath = data.pathEBFC;
    var emamiPath = data.pathEmami;
    var ourLogoFile = data.ourTeamLogoType === "EBFC" ? ebfcPath : emamiPath;
    var oppLogoFile = data.opponentLogo;

    var actualHomeLogo = data.isHomeTeam ? ourLogoFile : oppLogoFile;
    var actualAwayLogo = data.isHomeTeam ? oppLogoFile : ourLogoFile;

    var oldOurLogoFile = null;
    if (oldData) {
        oldOurLogoFile = oldData.ourTeamLogoType === "EBFC" ? oldData.pathEBFC : oldData.pathEmami;
    }
    
    var oldOppLogoFile = oldData ? oldData.opponentLogo : null;
    var oldActualHomeLogo = oldData && oldData.isHomeTeam ? oldOurLogoFile : oldOppLogoFile;
    var oldActualAwayLogo = oldData && oldData.isHomeTeam ? oldOppLogoFile : oldOurLogoFile;

    // Update Logos (Standard padding: 10px)
    var homeBoxes = findLayersByName(doc, "Box_HomeLogo");
    for (var h = 0; h < homeBoxes.length; h++) {
        if (actualHomeLogo) placeAndScaleLogo(doc, homeBoxes[h], actualHomeLogo, oldActualHomeLogo, 10);
    }

    var awayBoxes = findLayersByName(doc, "Box_AwayLogo");
    for (var a = 0; a < awayBoxes.length; a++) {
        if (actualAwayLogo) placeAndScaleLogo(doc, awayBoxes[a], actualAwayLogo, oldActualAwayLogo, 10);
    }

    // Update Lineup Specific Logos (Padding: 20px)
    var homeBoxesLineup = findLayersByName(doc, "Box_HomeLogo_Lineup");
    for (var hl = 0; hl < homeBoxesLineup.length; hl++) {
        if (actualHomeLogo) placeAndScaleLogo(doc, homeBoxesLineup[hl], actualHomeLogo, oldActualHomeLogo, 20);
    }

    var awayBoxesLineup = findLayersByName(doc, "Box_AwayLogo_Lineup");
    for (var al = 0; al < awayBoxesLineup.length; al++) {
        if (actualAwayLogo) placeAndScaleLogo(doc, awayBoxesLineup[al], actualAwayLogo, oldActualAwayLogo, 20);
    }

    // Align all info elements horizontally and perfectly center them globally
    alignHorizontalBlock(doc);

    alert("Matchday Details Updated Successfully!");
    } finally {
        // Clean up the memory once done
        currentLayerCache = null;
    }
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
    var dTourney = gTourney.add("dropdownlist", [0, 0, 250, 20]);
    
    function refreshTournamentDropdown() {
        dTourney.removeAll();
        var tourneyIdx = 0;
        for (var o = 0; o < data.tournaments.length; o++) {
            dTourney.add("item", data.tournaments[o].name);
            if (data.tournament === data.tournaments[o].name) {
                tourneyIdx = o;
            }
        }
        if (dTourney.items.length > 0) {
            dTourney.selection = tourneyIdx;
        }
    }
    refreshTournamentDropdown();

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


    // TAB 3: Settings
    var tabSettings = tpanel.add("tab", undefined, "Settings / Paths");
    tabSettings.margins = 15;
    tabSettings.alignChildren = "fill";

    var addPathRow = function(parentGroup, labelText, defaultPath) {
        var g = parentGroup.add("group");
        g.add("statictext", [0, 0, 70, 20], labelText);
        var tPath = g.add("edittext", [0, 0, 260, 20], defaultPath);
        var btn = g.add("button", undefined, "Browse");
        btn.onClick = function() {
            var f = File.openDialog("Select " + labelText);
            if (f) tPath.text = f.fsName;
        };
        return tPath;
    };

    var pnlTeam = tabSettings.add("panel", undefined, "Team Logos");
    pnlTeam.alignChildren = "fill";
    var inpEBFC = addPathRow(pnlTeam, "EBFC:", data.pathEBFC);
    var inpEmami = addPathRow(pnlTeam, "Emami EBFC:", data.pathEmami);

    var btnSaveTeamPaths = tabSettings.add("button", undefined, "Save Team Paths");
    btnSaveTeamPaths.alignment = "right";
    btnSaveTeamPaths.onClick = function() {
        data.pathEBFC = String(inpEBFC.text);
        data.pathEmami = String(inpEmami.text);
        saveData(data);
        alert("Team paths saved successfully!");
    };

    // TAB 4: Tournaments Management
    var tabTournaments = tpanel.add("tab", undefined, "Tournaments");
    tabTournaments.margins = 10;
    tabTournaments.alignChildren = "fill";
    tabTournaments.orientation = "row";

    // Left List
    var listGroup = tabTournaments.add("group");
    listGroup.orientation = "column";
    listGroup.alignChildren = "fill";
    var tList = listGroup.add("listbox", [0, 0, 150, 420]);

    // Right Forms
    var formGroup = tabTournaments.add("group");
    formGroup.orientation = "column";
    formGroup.alignChildren = "fill";
    formGroup.margins = [10, 0, 0, 0];
    
    var editPanel = formGroup.add("panel", undefined, "Edit Selected Tournament");
    editPanel.alignChildren = "left";
    editPanel.margins = 15;
    
    var gEditName = editPanel.add("group");
    gEditName.add("statictext", [0, 0, 80, 20], "Name/ID:");
    var eName = gEditName.add("edittext", [0, 0, 180, 20], "");
    
    var gEditText = editPanel.add("group");
    gEditText.add("statictext", [0, 0, 80, 20], "Full Text:");
    var eText = gEditText.add("edittext", [0, 0, 180, 20], "");

    var gEditLogo = editPanel.add("group");
    gEditLogo.add("statictext", [0, 0, 80, 20], "Logo Path:");
    var eLogo = gEditLogo.add("edittext", [0, 0, 180, 20], "");
    var btnBrowseEditLogo = gEditLogo.add("button", undefined, "Browse");
    btnBrowseEditLogo.onClick = function() {
        var f = File.openDialog("Select Tournament Logo");
        if (f) eLogo.text = f.fsName;
    };
    
    var editBtnGroup = editPanel.add("group");
    var btnSaveTourney = editBtnGroup.add("button", undefined, "Save Edits");
    var btnDelTourney = editBtnGroup.add("button", undefined, "Delete");

    var addPanel = formGroup.add("panel", undefined, "Add New Tournament");
    addPanel.alignChildren = "left";
    addPanel.margins = 15;
    
    var gAddName = addPanel.add("group");
    gAddName.add("statictext", [0, 0, 80, 20], "Name/ID:");
    var aName = gAddName.add("edittext", [0, 0, 180, 20], "");
    
    var gAddText = addPanel.add("group");
    gAddText.add("statictext", [0, 0, 80, 20], "Full Text:");
    var aText = gAddText.add("edittext", [0, 0, 180, 20], "");
    
    var gAddLogo = addPanel.add("group");
    gAddLogo.add("statictext", [0, 0, 80, 20], "Logo Path:");
    var aLogo = gAddLogo.add("edittext", [0, 0, 180, 20], "");
    var btnBrowseAddLogo = gAddLogo.add("button", undefined, "Browse");
    btnBrowseAddLogo.onClick = function() {
        var f = File.openDialog("Select Logo");
        if (f) aLogo.text = f.fsName;
    };

    var btnAddTourney = addPanel.add("button", undefined, "Create Tournament");
    
    function refreshList() {
        tList.removeAll();
        for (var i = 0; i < data.tournaments.length; i++) {
            tList.add("item", data.tournaments[i].name);
        }
    }
    
    tList.onChange = function() {
        if (tList.selection) {
            var sc = data.tournaments[tList.selection.index];
            eName.text = sc.name;
            eText.text = sc.text;
            eLogo.text = sc.logoPath;
        } else {
            eName.text = ""; eText.text = ""; eLogo.text = "";
        }
    };

    btnSaveTourney.onClick = function() {
        if (!tList.selection) return alert("Select a tournament first!");
        var rawName = String(eName.text);
        if (rawName === "") return alert("Name cannot be empty.");
        var idx = tList.selection.index;
        
        // If this tournament was the active one, update data.tournament to match the new name
        if (data.tournament === data.tournaments[idx].name) {
            data.tournament = rawName;
        }
        
        data.tournaments[idx].name = rawName;
        data.tournaments[idx].text = String(eText.text);
        data.tournaments[idx].logoPath = String(eLogo.text);
        
        saveData(data);
        refreshList();
        tList.selection = idx;
        refreshTournamentDropdown();
        alert("Tournament updated!");
    };
    
    btnDelTourney.onClick = function() {
        if (!tList.selection) return alert("Select a tournament first!");
        var idx = tList.selection.index;
        var tName = data.tournaments[idx].name;
        
        data.tournaments.splice(idx, 1);
        
        if (data.tournaments.length === 0) {
            data.tournaments.push({ name: "Default", text: "Default", logoPath: "" });
        }
        
        if (data.tournament === tName) {
            data.tournament = data.tournaments[0].name;
        }
        
        saveData(data);
        refreshList();
        if (data.tournaments.length > 0) tList.selection = 0;
        refreshTournamentDropdown();
        alert("Tournament deleted.");
    };

    btnAddTourney.onClick = function() {
        var rawName = String(aName.text);
        if (!rawName) return alert("Must provide a Name.");
        data.tournaments.push({
            name: rawName,
            text: String(aText.text),
            logoPath: String(aLogo.text)
        });
        saveData(data);
        aName.text = ""; aText.text = ""; aLogo.text = "";
        refreshList();
        tList.selection = data.tournaments.length - 1;
        refreshTournamentDropdown();
        alert("Tournament added!");
    };
    
    refreshList();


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
        data.opponentLogo = String(tOpponent.text);
        data.isHomeTeam = rHome.value;
        data.tournament = dTourney.selection ? String(dTourney.selection.text) : "ISL";
        data.matchDate = String(tDate.text);
        data.matchTime = String(tTime.text);
        data.matchVenue = String(tVenue.text);
        data.subs = String(tSubs.text);

        for (var i = 0; i < 11; i++) {
            data.lineups[i].num = String(lineupInputs[i].num.text);
            data.lineups[i].name = String(lineupInputs[i].name.text);
            data.lineups[i].isCaptain = lineupInputs[i].cChk.value;
            data.lineups[i].isGK = lineupInputs[i].gkChk.value;
        }

        data.pathEBFC = String(inpEBFC.text);
        data.pathEmami = String(inpEmami.text);

        // Save and run
        saveData(data);
        win.close();

        app.activeDocument.suspendHistory("Automate Matchday", "processDocument(_globalSessionData, _globalOldData)");
    };

    tpanel.selection = 0; // Force the Match Details tab to be active by default
    win.show();
}

var _globalSessionData;
var _globalOldData;

try {
    _globalSessionData = loadData();
    _globalOldData = JSON.parse(JSON.stringify(_globalSessionData));
    buildUI(_globalSessionData);
} catch (e) {
    alert("Error: " + e.message + "\nLine: " + e.line);
}
