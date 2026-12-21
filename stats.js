/*
 * Description:  Originally developed by William Meacham and David Lippman.
 *               This is an Open Educational Resource (OER) designed to help students
 *               understand the fundamental concepts of mathematics.
 *               Copyright 2017: NonCommercial ShareAlike - International 4.0
 */

(function (globalScope) {
    "use strict";

    var OUTPUT_IDS = ["xBar", "sumX", "sumXSqr", "sX", "sigmaX", "N", "minX", "Q1", "med", "Q3", "maxX"];

    function parseDataList(raw) {
        var text = String(raw == null ? "" : raw).trim();
        if (text === "") {
            return { ok: false, error: "Data List (L1) cannot be empty." };
        }

        var parts = text.split(",");
        var numbers = [];
        for (var i = 0; i < parts.length; i++) {
            var token = parts[i].trim().replace(/[\u2212\u2013\u2014]/g, "-");
            if (token === "") {
                return { ok: false, error: "Entry #" + (i + 1) + " is empty. Remove extra commas." };
            }
            if (!/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(token)) {
                return { ok: false, error: "Entry #" + (i + 1) + " (\"" + parts[i].trim() + "\") is not a valid number." };
            }
            var num = Number(token);
            if (!Number.isFinite(num)) {
                return { ok: false, error: "Entry #" + (i + 1) + " must be a finite number." };
            }
            numbers.push(num === 0 ? 0 : num);
        }
        return { ok: true, values: numbers };
    }

    function formatDisplay(num) {
        if (!Number.isFinite(num)) {
            return "";
        }
        if (num === 0) {
            return "0";
        }
        var rounded = Number(num.toPrecision(10));
        return String(rounded === 0 ? 0 : rounded);
    }

    function getMedian(sorted, start, length) {
        if (length % 2 === 1) {
            return sorted[start + Math.floor(length / 2)];
        }
        var mid = start + length / 2;
        return (sorted[mid - 1] + sorted[mid]) / 2;
    }

    function setStatus(message, kind) {
        var el = document.getElementById("Status");
        if (!el) {
            return;
        }
        el.className = "status-box" + (kind ? " status-" + kind : "");
        el.textContent = message;
    }

    function clearOutputs() {
        OUTPUT_IDS.forEach(function (id) {
            var el = document.getElementById(id);
            if (el) {
                el.value = "";
            }
        });
    }

    function calcStats() {
        var dataEl = document.getElementById("data");
        if (!dataEl) {
            return false;
        }
        dataEl.removeAttribute("aria-invalid");

        var parsed = parseDataList(dataEl.value);
        if (!parsed.ok) {
            clearOutputs();
            setStatus("Error: " + parsed.error, "error");
            dataEl.setAttribute("aria-invalid", "true");
            dataEl.focus();
            return false;
        }

        var sorted = parsed.values.slice().sort(function (a, b) {
            return a - b;
        });
        var n = sorted.length;
        var sumX = 0;
        var sumXSqr = 0;
        for (var i = 0; i < n; i++) {
            sumX += sorted[i];
            sumXSqr += sorted[i] * sorted[i];
        }
        var xBar = sumX / n;

        var allEqual = sorted[0] === sorted[n - 1];
        var sumSqDiff = 0;
        if (!allEqual) {
            for (var j = 0; j < n; j++) {
                var diff = sorted[j] - xBar;
                sumSqDiff += diff * diff;
            }
        }

        var sigmaX = Math.sqrt(sumSqDiff / n);
        var sX = n >= 2 ? formatDisplay(Math.sqrt(sumSqDiff / (n - 1))) : "N/A";
        var minX = sorted[0];
        var maxX = sorted[n - 1];
        var med = getMedian(sorted, 0, n);
        var q1 = n === 1 ? sorted[0] : getMedian(sorted, 0, Math.floor(n / 2));
        var q3 = n === 1 ? sorted[0] : getMedian(sorted, Math.ceil(n / 2), Math.floor(n / 2));

        var results = {
            xBar: formatDisplay(xBar),
            sumX: formatDisplay(sumX),
            sumXSqr: formatDisplay(sumXSqr),
            sX: sX,
            sigmaX: formatDisplay(sigmaX),
            N: String(n),
            minX: formatDisplay(minX),
            Q1: formatDisplay(q1),
            med: formatDisplay(med),
            Q3: formatDisplay(q3),
            maxX: formatDisplay(maxX)
        };

        OUTPUT_IDS.forEach(function (id) {
            document.getElementById(id).value = results[id];
        });

        setStatus(
            "Solved 1-Var Stats for n = " + results.N + ": x\u0304 = " + results.xBar + ", Sx = " + results.sX + ", \u03c3x = " + results.sigmaX + ", Med = " + results.med,
            "success"
        );
        return true;
    }

    function resetStats() {
        var dataEl = document.getElementById("data");
        if (dataEl) {
            dataEl.value = "0";
            dataEl.removeAttribute("aria-invalid");
        }
        clearOutputs();
        setStatus("All fields reset. Enter a comma-separated data list (L1) and select Solve 1-Var Stats.", "");
    }

    function init() {
        if (typeof document === "undefined") {
            return;
        }
        var dataEl = document.getElementById("data");
        if (dataEl) {
            dataEl.addEventListener("input", function () {
                dataEl.removeAttribute("aria-invalid");
            });
        }
        var solveBtn = document.getElementById("solveBtn");
        if (solveBtn) {
            solveBtn.addEventListener("click", calcStats);
        }
        var resetBtn = document.getElementById("resetBtn");
        if (resetBtn) {
            resetBtn.addEventListener("click", resetStats);
        }
        var form = document.getElementById("statsForm");
        if (form) {
            form.addEventListener("submit", function (e) {
                e.preventDefault();
                calcStats();
            });
        }
    }

    if (typeof document !== "undefined") {
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", init);
        } else {
            init();
        }
    }

    globalScope.calcStats = calcStats;
    globalScope.resetStats = resetStats;
})(typeof window !== "undefined" ? window : globalThis);
