const ownName = document.getElementById("floatingOwnName");
const otherNames = document.getElementById("floatingOtherNames");
const greeting = document.getElementById("floatingGreeting");
const activity = document.getElementById("floatingActivity");
const dateInput = document.getElementById("date");
const timeInput = document.getElementById("time");
const place = document.getElementById("floatingPlace");
const generatedText = document.getElementById("floatingGeneratedText");
const plannerForm = document.getElementById("activityPlanner");

function refreshText() {
    generatedText.value = `${greeting.value} ${otherNames.value}, it's me ${ownName.value}. Let's do something together:` +
        ` When? ${dateInput.value}, ${timeInput.value}. Where? ${place.value}. What? ${activity.value}.`;
}

function copyToClipboard() {
    refreshText();
    generatedText.select();
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(generatedText.value).catch(() => {
            document.execCommand("copy");
        });
    } else {
        document.execCommand("copy");
    }
}

if (plannerForm) {
    plannerForm.addEventListener("input", refreshText);
    plannerForm.addEventListener("change", refreshText);
}

function scaleP5Frames() {
    document.querySelectorAll(".p5-frame-wrap").forEach((wrap) => {
        const iframe = wrap.querySelector("iframe");
        if (!iframe || wrap.clientWidth === 0) return;
        const scale = Math.min(1, wrap.clientWidth / 400);
        iframe.style.transform = scale < 1 ? `scale(${scale})` : "";
        wrap.style.height = `${Math.round(400 * scale)}px`;
    });
}

window.addEventListener("load", scaleP5Frames);
window.addEventListener("resize", scaleP5Frames);
document.addEventListener("shown.bs.collapse", scaleP5Frames);
scaleP5Frames();