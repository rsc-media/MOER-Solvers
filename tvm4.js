/*
 * Description:  Originally developed by William Meacham, David Lippman and Frank Marfai
 *               in collaboration with Phoenix College and Scottsdale Community College.
 *               This is an Open Educational Resource (OER) designed to help students
 *               understand the fundamental concepts of mathematics.
 *               Copyright 2017: NonCommercial ShareAlike - International 4.0
 */

(function (globalScope) {
    "use strict";

    var FIELD_IDS = ["N", "I", "PV", "PMT", "FV", "PY", "CY"];
    var FIELD_LABELS = {
        N: "N (Number of Payment Periods)",
        I: "I% (Annual Interest Rate)",
        PV: "PV (Present Value)",
        PMT: "PMT (Payment per Period)",
        FV: "FV (Future Value)",
        PY: "P/Y (Payments per Year)",
        CY: "C/Y (Compounding Periods per Year)"
    };

    var internalValues = {
        N: null,
        I: null,
        PV: null,
        PMT: null,
        FV: null,
        PY: null,
        CY: null
    };

    var lastDisplayed = {
        N: null,
        I: null,
        PV: null,
        PMT: null,
        FV: null,
        PY: null,
        CY: null
    };

    /**
     * Normalizes and parses a user-entered numeric string consistently across devices/locales.
     * Rejects empty strings and ambiguous comma formats instead of silently truncating.
     */
    function parseNumericInput(raw) {
        if (typeof raw === "number") {
            return Number.isFinite(raw) ? { ok: true, value: raw } : { ok: false, error: "must be a finite number." };
        }
        if (typeof raw !== "string") {
            return { ok: false, error: "is not a valid entry." };
        }

        var trimmed = raw.trim();
        if (trimmed === "") {
            return { ok: false, error: "cannot be empty. Enter 0 if unused." };
        }

        // Normalize Unicode minus / dashes from mobile keyboards or copy-paste
        var normalized = trimmed.replace(/[\u2212\u2013\u2014]/g, "-");

        if (normalized.indexOf(",") !== -1) {
            if (/^[+-]?\d{1,3}(,\d{3})+(\.\d*)?$/.test(normalized)) {
                normalized = normalized.replace(/,/g, "");
            } else {
                return { ok: false, error: "contains an invalid comma. Use a period (.) for decimals." };
            }
        }

        if (!/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(normalized)) {
            return { ok: false, error: "is not a valid number." };
        }

        var num = Number(normalized);
        if (!Number.isFinite(num)) {
            return { ok: false, error: "must be a finite number." };
        }

        return { ok: true, value: num === 0 ? 0 : num };
    }

    /**
     * Formats a number with TI-84-style 10-significant-digit display precision.
     */
    function formatDisplay(num) {
        if (!Number.isFinite(num)) {
            return "";
        }
        if (Math.abs(num) < 1e-13) {
            return "0";
        }
        var rounded = Number(num.toPrecision(10));
        if (rounded === 0) {
            return "0";
        }
        return String(rounded);
    }

    /**
     * Computes effective interest rate per payment period from nominal annual rate I%, P/Y, and C/Y.
     */
    function getEffectiveRate(annualPercent, py, cy) {
        if (!(py > 0) || !(cy > 0)) {
            return { ok: false, error: "P/Y and C/Y must both be greater than 0." };
        }
        if (annualPercent === 0) {
            return { ok: true, rate: 0 };
        }
        var ic = annualPercent / (100 * cy);
        if (ic <= -1) {
            return { ok: false, error: "Interest rate per compounding period must be greater than -100%." };
        }
        if (py === cy) {
            return { ok: true, rate: ic };
        }
        var rate = Math.expm1((cy / py) * Math.log1p(ic));
        if (!Number.isFinite(rate) || rate <= -1) {
            return { ok: false, error: "Effective interest rate is out of range." };
        }
        return { ok: true, rate: rate };
    }

    /**
     * Recovers nominal annual interest rate I% from effective periodic rate r, P/Y, and C/Y.
     */
    function getNominalPercent(rate, py, cy) {
        if (rate === 0) {
            return 0;
        }
        if (py === cy) {
            return rate * 100 * cy;
        }
        return 100 * cy * Math.expm1((py / cy) * Math.log1p(rate));
    }

    function compoundFactor(rate, n) {
        if (rate === 0 || n === 0) {
            return 1;
        }
        return Math.exp(n * Math.log1p(rate));
    }

    function compoundFactorMinus1(rate, n) {
        if (rate === 0 || n === 0) {
            return 0;
        }
        return Math.expm1(n * Math.log1p(rate));
    }

    function timingFactor(pmtMode) {
        return pmtMode === "BEGIN" ? 1 : 0;
    }

    function solveFV(params) {
        var eff = getEffectiveRate(params.I, params.PY, params.CY);
        if (!eff.ok) {
            return eff;
        }
        var r = eff.rate;
        var k = timingFactor(params.pmtMode);
        var fv;
        if (r === 0) {
            fv = -(params.PV + params.PMT * params.N);
        } else {
            var x = compoundFactor(r, params.N);
            var a = compoundFactorMinus1(r, params.N) / r;
            fv = -(params.PV * x + params.PMT * (1 + r * k) * a);
        }
        if (!Number.isFinite(fv)) {
            return { ok: false, error: "FV overflowed numeric range." };
        }
        return { ok: true, value: fv === 0 ? 0 : fv };
    }

    function solvePV(params) {
        var eff = getEffectiveRate(params.I, params.PY, params.CY);
        if (!eff.ok) {
            return eff;
        }
        var r = eff.rate;
        var k = timingFactor(params.pmtMode);
        var pv;
        if (r === 0) {
            pv = -(params.FV + params.PMT * params.N);
        } else {
            var x = compoundFactor(r, params.N);
            var a = compoundFactorMinus1(r, params.N) / r;
            pv = -(params.FV + params.PMT * (1 + r * k) * a) / x;
        }
        if (!Number.isFinite(pv)) {
            return { ok: false, error: "PV overflowed numeric range." };
        }
        return { ok: true, value: pv === 0 ? 0 : pv };
    }

    function solvePMT(params) {
        if (params.N === 0) {
            return { ok: false, error: "Cannot solve for PMT when N is 0." };
        }
        var eff = getEffectiveRate(params.I, params.PY, params.CY);
        if (!eff.ok) {
            return eff;
        }
        var r = eff.rate;
        var k = timingFactor(params.pmtMode);
        var pmt;
        if (r === 0) {
            pmt = -(params.PV + params.FV) / params.N;
        } else {
            var x = compoundFactor(r, params.N);
            var a = compoundFactorMinus1(r, params.N) / r;
            var denom = (1 + r * k) * a;
            if (denom === 0) {
                return { ok: false, error: "Cannot solve for PMT with these values." };
            }
            pmt = -(params.FV + params.PV * x) / denom;
        }
        if (!Number.isFinite(pmt)) {
            return { ok: false, error: "PMT overflowed numeric range." };
        }
        return { ok: true, value: pmt === 0 ? 0 : pmt };
    }

    function solveN(params) {
        var eff = getEffectiveRate(params.I, params.PY, params.CY);
        if (!eff.ok) {
            return eff;
        }
        var r = eff.rate;
        var k = timingFactor(params.pmtMode);
        var n;
        if (r === 0) {
            if (params.PMT === 0) {
                return { ok: false, error: "Cannot solve for N when both I% and PMT are 0." };
            }
            n = -(params.PV + params.FV) / params.PMT;
        } else {
            var padj = params.PMT * (1 + r * k);
            var num = padj - params.FV * r;
            var den = padj + params.PV * r;
            if (den === 0 || num / den <= 0) {
                return { ok: false, error: "No real solution for N with the given values." };
            }
            n = Math.log(num / den) / Math.log1p(r);
        }
        if (!Number.isFinite(n)) {
            return { ok: false, error: "No real solution for N with the given values." };
        }
        return { ok: true, value: n === 0 ? 0 : n };
    }

    /**
     * Evaluates g(u) and dg/du for u = ln(1 + r) >= 0 in the discounted TVM equation:
     * g(u) = PV + PMT * (1 + k * r) * (1 - (1 + r)^(-N)) / r + FV * (1 + r)^(-N)
     */
    function evalTVMDiscounted(u, n, pv, pmt, fv, k) {
        var eNegN = Math.exp(-n * u);
        var a, da;

        if (Math.abs(u) < 1e-5 && Math.abs(n * u) < 1e-4) {
            var c1 = -(n + 1) / 2;
            var c2 = ((n + 1) * (2 * n + 1)) / 12;
            var c3 = -((n + 1) * (n * n + n)) / 24;
            a = n * (1 + u * (c1 + u * (c2 + u * c3)));
            da = n * (c1 + u * (2 * c2 + u * 3 * c3));
        } else {
            var r = Math.expm1(u);
            var onePlusR = 1 + r;
            var oneMinusE = -Math.expm1(-n * u);
            a = oneMinusE / r;
            da = (r * n * eNegN - oneMinusE * onePlusR) / (r * r);
        }

        var b, db;
        if (k === 1) {
            var factor = Math.exp(u);
            b = factor * a;
            db = factor * (a + da);
        } else {
            b = a;
            db = da;
        }

        var g = pv + pmt * b + fv * eNegN;
        var dg = pmt * db - n * fv * eNegN;
        return { f: g, df: dg };
    }

    /**
     * Evaluates h(u) = e^(N*u) * g(u) and dh/du for u = ln(1 + r) <= 0 in the compounded TVM equation:
     * h(u) = PV * (1 + r)^N + PMT * (1 + k * r) * ((1 + r)^N - 1) / r + FV
     * Bounded for all u <= 0 and arbitrary N > 0.
     */
    function evalTVMCompounded(u, n, pv, pmt, fv, k) {
        var ePosN = Math.exp(n * u);
        var a, da;

        if (Math.abs(u) < 1e-5 && Math.abs(n * u) < 1e-4) {
            var c1 = (n - 1) / 2;
            var c2 = ((n - 1) * (2 * n - 1)) / 12;
            var c3 = ((n - 1) * n * (n - 1)) / 24;
            a = n * (1 + u * (c1 + u * (c2 + u * c3)));
            da = n * (c1 + u * (2 * c2 + u * 3 * c3));
        } else {
            var r = Math.expm1(u);
            var onePlusR = 1 + r;
            var eMinus1 = Math.expm1(n * u);
            a = eMinus1 / r;
            da = (r * n * ePosN - eMinus1 * onePlusR) / (r * r);
        }

        var b, db;
        if (k === 1) {
            var factor = Math.exp(u);
            b = factor * a;
            db = factor * (a + da);
        } else {
            b = a;
            db = da;
        }

        var h = pv * ePosN + pmt * b + fv;
        var dh = n * pv * ePosN + pmt * db;
        return { f: h, df: dh };
    }

    function solveI(params) {
        if (!(params.PY > 0) || !(params.CY > 0)) {
            return { ok: false, error: "P/Y and C/Y must both be greater than 0." };
        }
        if (!(params.N > 0)) {
            return { ok: false, error: "N must be greater than 0 to solve for I%." };
        }

        var n = params.N;
        var pv = params.PV;
        var pmt = params.PMT;
        var fv = params.FV;
        var k = timingFactor(params.pmtMode);

        // Closed-form solution when PMT is 0
        if (pmt === 0) {
            if (pv === 0 && fv === 0) {
                return { ok: false, error: "Cannot determine I% when PV, PMT, and FV are all 0." };
            }
            if (pv === 0 || fv === 0) {
                return { ok: false, error: "No real interest rate exists when PMT is 0 and PV or FV is 0." };
            }
            var ratio = -fv / pv;
            if (ratio <= 0) {
                return { ok: false, error: "No real interest rate exists because PV and FV have the same sign." };
            }
            var rClosed = Math.expm1(Math.log(ratio) / n);
            var nominalClosed = getNominalPercent(rClosed, params.PY, params.CY);
            return Number.isFinite(nominalClosed)
                ? { ok: true, value: nominalClosed === 0 ? 0 : nominalClosed }
                : { ok: false, error: "Interest rate is out of numeric range." };
        }

        // Check if all non-zero cash flows have the same sign (impossible to balance for r > -1)
        var hasPos = pv > 0 || pmt > 0 || fv > 0;
        var hasNeg = pv < 0 || pmt < 0 || fv < 0;
        if (!(hasPos && hasNeg)) {
            return { ok: false, error: "No real interest rate exists when all cash flows have the same sign." };
        }

        var scale = Math.max(Math.abs(pv), Math.abs(pmt * n), Math.abs(fv), 1);
        var fTol = 1e-12 * scale;
        var uTol = 1e-13;

        // Exact check at r = 0 (u = 0)
        var atZero = evalTVMDiscounted(0, n, pv, pmt, fv, k);
        if (Math.abs(atZero.f) <= fTol) {
            return { ok: true, value: 0 };
        }

        // Scan symmetric grid in u = ln(1 + r) to bracket a root, preferring non-negative rates closest to 0 first
        var posGrid = [0, 1e-5, 1e-4, 1e-3, 5e-3, 0.01, 0.02, 0.05, 0.1, 0.25, 0.5, 1, 2, 4, 8, 12];
        var negGrid = [0, -1e-5, -1e-4, -1e-3, -5e-3, -0.01, -0.02, -0.05, -0.1, -0.25, -0.5, -1, -2, -4, -8, -12];

        function findBracket(grid, evalFn) {
            var prevU = grid[0];
            var prevEval = evalFn(prevU, n, pv, pmt, fv, k);
            for (var idx = 1; idx < grid.length; idx++) {
                var curU = grid[idx];
                var curEval = evalFn(curU, n, pv, pmt, fv, k);
                if (!Number.isFinite(curEval.f)) {
                    break;
                }
                if (Math.abs(curEval.f) <= fTol) {
                    return { exactU: curU, evalFn: evalFn };
                }
                if ((prevEval.f < 0 && curEval.f > 0) || (prevEval.f > 0 && curEval.f < 0)) {
                    return { a: Math.min(prevU, curU), b: Math.max(prevU, curU), evalFn: evalFn };
                }
                prevU = curU;
                prevEval = curEval;
            }
            return null;
        }

        var bracket = findBracket(posGrid, evalTVMDiscounted) || findBracket(negGrid, evalTVMCompounded);
        if (!bracket) {
            return { ok: false, error: "The Nominal Rate cannot be computed for the given values." };
        }

        var uSolution;
        if (typeof bracket.exactU === "number") {
            uSolution = bracket.exactU;
        } else {
            // Bracketed Newton-Raphson (RTSAFE)
            var evalFn = bracket.evalFn;
            var xl = bracket.a;
            var xh = bracket.b;
            var fl = evalFn(xl, n, pv, pmt, fv, k).f;
            var fh = evalFn(xh, n, pv, pmt, fv, k).f;

            if (fl > 0) {
                var tmp = xl;
                xl = xh;
                xh = tmp;
                var tmpF = fl;
                fl = fh;
                fh = tmpF;
            }

            var rts = 0.5 * (xl + xh);
            var dxOld = Math.abs(xh - xl);
            var dx = dxOld;
            var cur = evalFn(rts, n, pv, pmt, fv, k);

            for (var iter = 0; iter < 100; iter++) {
                if (Math.abs(cur.f) <= fTol || Math.abs(dx) <= uTol) {
                    break;
                }
                var outOfRange = ((rts - xh) * cur.df - cur.f) * ((rts - xl) * cur.df - cur.f) > 0;
                var slowStep = Math.abs(2 * cur.f) > Math.abs(dxOld * cur.df);

                if (!Number.isFinite(cur.df) || cur.df === 0 || outOfRange || slowStep) {
                    dxOld = dx;
                    dx = 0.5 * (xh - xl);
                    rts = xl + dx;
                    if (xl === rts) {
                        break;
                    }
                } else {
                    dxOld = dx;
                    dx = cur.f / cur.df;
                    var temp = rts;
                    rts -= dx;
                    if (temp === rts) {
                        break;
                    }
                }

                cur = evalFn(rts, n, pv, pmt, fv, k);
                if (cur.f < 0) {
                    xl = rts;
                } else {
                    xh = rts;
                }
            }
            uSolution = rts;
        }

        var rSolved = Math.expm1(uSolution);
        var nominalSolved = getNominalPercent(rSolved, params.PY, params.CY);
        if (!Number.isFinite(nominalSolved)) {
            return { ok: false, error: "Interest rate is out of numeric range." };
        }
        return { ok: true, value: Math.abs(nominalSolved) < 1e-13 ? 0 : nominalSolved };
    }

    // --- DOM Integration ---

    function setStatus(message, kind) {
        var statusEl = document.getElementById("Status");
        if (!statusEl) {
            return;
        }
        statusEl.className = "status-box" + (kind ? " status-" + kind : "");
        if ("value" in statusEl && statusEl.tagName === "TEXTAREA") {
            statusEl.value = message;
        } else {
            statusEl.textContent = message;
        }
    }

    function clearInvalidStates() {
        for (var i = 0; i < FIELD_IDS.length; i++) {
            var el = document.getElementById(FIELD_IDS[i]);
            if (el) {
                el.removeAttribute("aria-invalid");
            }
        }
    }

    function getPMTMode() {
        var beginRadio = document.getElementById("pmtBegin");
        return beginRadio && beginRadio.checked ? "BEGIN" : "END";
    }

    function readAllInputs() {
        clearInvalidStates();
        var values = {};
        for (var i = 0; i < FIELD_IDS.length; i++) {
            var id = FIELD_IDS[i];
            var el = document.getElementById(id);
            if (!el) {
                return { ok: false, fieldId: id, message: "Missing field " + id + "." };
            }
            if (internalValues[id] !== null && el.value === lastDisplayed[id]) {
                values[id] = internalValues[id];
                continue;
            }
            var parsed = parseNumericInput(el.value);
            if (!parsed.ok) {
                return {
                    ok: false,
                    fieldId: id,
                    message: "Error: " + FIELD_LABELS[id] + " " + parsed.error
                };
            }
            internalValues[id] = parsed.value;
            values[id] = parsed.value;
        }

        if (!(values.PY > 0)) {
            return { ok: false, fieldId: "PY", message: "Error: " + FIELD_LABELS.PY + " must be greater than 0." };
        }
        if (!(values.CY > 0)) {
            return { ok: false, fieldId: "CY", message: "Error: " + FIELD_LABELS.CY + " must be greater than 0." };
        }

        values.pmtMode = getPMTMode();
        return { ok: true, values: values };
    }

    function reportFieldError(fieldId, message) {
        setStatus(message, "error");
        var el = document.getElementById(fieldId);
        if (el) {
            el.setAttribute("aria-invalid", "true");
            el.focus();
        }
    }

    function solveField(targetId, solverFn) {
        var inputResult = readAllInputs();
        if (!inputResult.ok) {
            reportFieldError(inputResult.fieldId, inputResult.message);
            return false;
        }

        var solved = solverFn(inputResult.values);
        if (!solved.ok) {
            setStatus("Error: " + solved.error, "error");
            return false;
        }

        var formatted = formatDisplay(solved.value);
        internalValues[targetId] = solved.value;
        lastDisplayed[targetId] = formatted;

        var targetEl = document.getElementById(targetId);
        if (targetEl) {
            targetEl.value = formatted;
            targetEl.removeAttribute("aria-invalid");
        }

        var displayName = targetId === "I" ? "I%" : targetId;
        setStatus("Solved " + displayName + " = " + formatted, "success");
        return true;
    }

    function validateInput() {
        var result = readAllInputs();
        if (!result.ok) {
            reportFieldError(result.fieldId, result.message);
            return false;
        }
        return true;
    }

    function updateCY() {
        var pyEl = document.getElementById("PY");
        var cyEl = document.getElementById("CY");
        if (!pyEl || !cyEl) {
            return;
        }
        var parsed = parseNumericInput(pyEl.value);
        if (parsed.ok && parsed.value > 0) {
            internalValues.PY = parsed.value;
            internalValues.CY = parsed.value;
            var formatted = formatDisplay(parsed.value);
            lastDisplayed.CY = formatted;
            cyEl.value = formatted;
            cyEl.removeAttribute("aria-invalid");
        }
    }

    function resetTVM() {
        var defaults = { N: "0", I: "0", PV: "0", PMT: "0", FV: "0", PY: "12", CY: "12" };
        for (var i = 0; i < FIELD_IDS.length; i++) {
            var id = FIELD_IDS[i];
            var el = document.getElementById(id);
            internalValues[id] = null;
            lastDisplayed[id] = null;
            if (el) {
                el.value = defaults[id];
                el.removeAttribute("aria-invalid");
            }
        }
        var endRadio = document.getElementById("pmtEnd");
        if (endRadio) {
            endRadio.checked = true;
        }
        setStatus("All fields reset to defaults.", "info");
    }

    function bigN() {
        return solveField("N", solveN);
    }

    function interest() {
        return solveField("I", solveI);
    }

    function PV() {
        return solveField("PV", solvePV);
    }

    function PMT() {
        return solveField("PMT", solvePMT);
    }

    function FV() {
        return solveField("FV", solveFV);
    }

    function initListeners() {
        if (typeof document === "undefined") {
            return;
        }
        for (var i = 0; i < FIELD_IDS.length; i++) {
            (function (id) {
                var el = document.getElementById(id);
                if (!el) {
                    return;
                }
                el.addEventListener("input", function () {
                    internalValues[id] = null;
                    lastDisplayed[id] = null;
                    el.removeAttribute("aria-invalid");
                });
            })(FIELD_IDS[i]);
        }

        var buttonHandlers = {
            NSubmit: bigN,
            ISubmit: interest,
            PVSubmit: PV,
            PMTSubmit: PMT,
            FVSubmit: FV,
            resetBtn: resetTVM
        };
        for (var btnId in buttonHandlers) {
            if (Object.prototype.hasOwnProperty.call(buttonHandlers, btnId)) {
                var btn = document.getElementById(btnId);
                if (btn) {
                    btn.addEventListener("click", buttonHandlers[btnId]);
                }
            }
        }

        var pyEl = document.getElementById("PY");
        if (pyEl) {
            pyEl.addEventListener("change", updateCY);
        }

        var formEl = document.getElementById("tvmForm");
        if (formEl) {
            formEl.addEventListener("submit", function (e) {
                e.preventDefault();
            });
        }
    }

    if (typeof document !== "undefined") {
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", initListeners);
        } else {
            initListeners();
        }
    }

    // Expose global handlers for browser inline onclick / onchange attributes
    if (typeof globalScope !== "undefined") {
        globalScope.bigN = bigN;
        globalScope.interest = interest;
        globalScope.PV = PV;
        globalScope.PMT = PMT;
        globalScope.FV = FV;
        globalScope.updateCY = updateCY;
        globalScope.resetTVM = resetTVM;
        globalScope.validateInput = validateInput;
    }

    // Export pure solver and parser API for automated testing in CommonJS / Node.js
    if (typeof module !== "undefined" && module.exports) {
        module.exports = {
            parseNumericInput: parseNumericInput,
            formatDisplay: formatDisplay,
            getEffectiveRate: getEffectiveRate,
            getNominalPercent: getNominalPercent,
            solveFV: solveFV,
            solvePV: solvePV,
            solvePMT: solvePMT,
            solveN: solveN,
            solveI: solveI
        };
    }
})(typeof window !== "undefined" ? window : globalThis);
