/*
 * Description:  Originally developed by William Meacham and David Lippman.
 *               This is an Open Educational Resource (OER) designed to help students
 *               understand the fundamental concepts of mathematics.
 *               Copyright 2017: NonCommercial ShareAlike - International 4.0
 */

(function (globalScope) {
    "use strict";

    var MAX_N = 10000;

    function parseNonNegativeInt(raw) {
        var s = String(raw == null ? "" : raw).trim().replace(/[\u2212\u2013\u2014]/g, "-");
        if (s === "") {
            return { ok: false, error: "cannot be empty." };
        }
        if (/^-/.test(s)) {
            return { ok: false, error: "must be 0 or greater." };
        }
        if (s.indexOf(",") !== -1) {
            if (/^\d{1,3}(,\d{3})+$/.test(s)) {
                s = s.replace(/,/g, "");
            } else {
                return { ok: false, error: "contains an invalid comma." };
            }
        }
        if (!/^\d+$/.test(s)) {
            return { ok: false, error: "must be a whole number (non-negative integer)." };
        }
        var n = Number(s);
        if (!Number.isSafeInteger(n) || n > MAX_N) {
            return { ok: false, error: "must be " + MAX_N.toLocaleString("en-US") + " or less." };
        }
        return { ok: true, value: n };
    }

    function factorialBigInt(n) {
        var res = 1n;
        for (var i = 2; i <= n; i++) {
            res *= BigInt(i);
        }
        return res;
    }

    function permBigInt(n, r) {
        var res = 1n;
        for (var i = n - r + 1; i <= n; i++) {
            res *= BigInt(i);
        }
        return res;
    }

    function combBigInt(n, r) {
        var k = Math.min(r, n - r);
        var res = 1n;
        for (var i = 1; i <= k; i++) {
            res = (res * BigInt(n - k + i)) / BigInt(i);
        }
        return res;
    }

    function formatBigInt(val) {
        var s = val.toString();
        if (s.length <= 20) {
            return s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        }
        var exp = s.length - 1;
        var head = Number(s.slice(0, 10));
        if (Number(s[10]) >= 5) {
            head += 1;
            if (head === 10000000000) {
                head = 1000000000;
                exp += 1;
            }
        }
        var headStr = String(head);
        var mantissa = (headStr[0] + "." + headStr.slice(1)).replace(/\.?0+$/, "");
        return mantissa + "e+" + exp;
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
        ["NFact", "Perm", "Comb"].forEach(function (id) {
            var el = document.getElementById(id);
            if (el) {
                el.value = "";
            }
        });
    }

    function reportError(fieldId, message) {
        clearOutputs();
        setStatus("Error: " + message, "error");
        var el = document.getElementById(fieldId);
        if (el) {
            el.setAttribute("aria-invalid", "true");
            el.focus();
        }
    }

    function PC() {
        var nEl = document.getElementById("N");
        var rEl = document.getElementById("R");
        if (!nEl || !rEl) {
            return false;
        }
        nEl.removeAttribute("aria-invalid");
        rEl.removeAttribute("aria-invalid");

        var nParsed = parseNonNegativeInt(nEl.value);
        if (!nParsed.ok) {
            reportError("N", "n (Total items) " + nParsed.error);
            return false;
        }
        var rParsed = parseNonNegativeInt(rEl.value);
        if (!rParsed.ok) {
            reportError("R", "r (Selected items) " + rParsed.error);
            return false;
        }

        var n = nParsed.value;
        var r = rParsed.value;
        if (r > n) {
            reportError("R", "r must be less than or equal to n (n ≥ r).");
            return false;
        }

        var nFactStr = formatBigInt(factorialBigInt(n));
        var permStr = formatBigInt(permBigInt(n, r));
        var combStr = formatBigInt(combBigInt(n, r));

        document.getElementById("NFact").value = nFactStr;
        document.getElementById("Perm").value = permStr;
        document.getElementById("Comb").value = combStr;
        setStatus("Solved for n = " + n + ", r = " + r + ": n! = " + nFactStr + ", nPr = " + permStr + ", nCr = " + combStr, "success");
        return true;
    }

    function resetCP() {
        document.getElementById("N").value = "0";
        document.getElementById("R").value = "0";
        document.getElementById("N").removeAttribute("aria-invalid");
        document.getElementById("R").removeAttribute("aria-invalid");
        clearOutputs();
        setStatus("All fields reset. Enter n and r and select Solve.", "");
    }

    function init() {
        if (typeof document === "undefined") {
            return;
        }
        ["N", "R"].forEach(function (id) {
            var el = document.getElementById(id);
            if (el) {
                el.addEventListener("input", function () {
                    el.removeAttribute("aria-invalid");
                });
            }
        });
        var solveBtn = document.getElementById("PCSubmit");
        if (solveBtn) {
            solveBtn.addEventListener("click", PC);
        }
        var resetBtn = document.getElementById("resetBtn");
        if (resetBtn) {
            resetBtn.addEventListener("click", resetCP);
        }
        var form = document.getElementById("cpForm");
        if (form) {
            form.addEventListener("submit", function (e) {
                e.preventDefault();
                PC();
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

    globalScope.PC = PC;
    globalScope.resetCP = resetCP;
})(typeof window !== "undefined" ? window : globalThis);
