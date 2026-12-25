/** Runs in the report. Without it, the links still work. */
export const pageScript = `
const startTime = document.querySelector("time");
startTime.textContent = new Date(startTime.dateTime).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short" });

for (const tabList of document.querySelectorAll("[role=tablist]")) {
  const caseTabs = [...tabList.querySelectorAll("[role=tab]")];
  const chooseTab = (chosenTab) => {
    for (const caseTab of caseTabs) {
      const isChosen = caseTab === chosenTab;
      caseTab.setAttribute("aria-selected", String(isChosen));
      caseTab.tabIndex = isChosen ? 0 : -1;
      document.getElementById(caseTab.getAttribute("aria-controls")).hidden = !isChosen;
    }
  };
  tabList.addEventListener("click", (clickEvent) => {
    const clickedTab = clickEvent.target.closest("[role=tab]");
    if (clickedTab) chooseTab(clickedTab);
  });
  tabList.addEventListener("keydown", (keyEvent) => {
    const tabIndex = caseTabs.indexOf(document.activeElement);
    const nextIndex = {
      ArrowRight: (tabIndex + 1) % caseTabs.length,
      ArrowLeft: (tabIndex - 1 + caseTabs.length) % caseTabs.length,
      Home: 0,
      End: caseTabs.length - 1,
    }[keyEvent.key];
    if (nextIndex === undefined) return;
    keyEvent.preventDefault();
    chooseTab(caseTabs[nextIndex]);
    caseTabs[nextIndex].focus();
  });
}

const scenarioNav = document.querySelector("nav");
const scenarioLinks = [...scenarioNav.querySelectorAll("a")];
const scenarioSections = scenarioLinks.map((scenarioLink) => document.querySelector(scenarioLink.hash));
let markedLink;
// Set by a click, until the reader scrolls: the last scenarios may be too short to reach the top.
let clickedLink;
function markLink() {
  const topLine = scenarioNav.offsetHeight + 40;
  const readIndex = scenarioSections.findLastIndex(
    (scenarioSection) => scenarioSection.getBoundingClientRect().top <= topLine,
  );
  const nextLink = clickedLink ?? scenarioLinks[readIndex];
  if (nextLink === markedLink) return;
  markedLink?.removeAttribute("aria-current");
  nextLink?.setAttribute("aria-current", "true");
  markedLink = nextLink;
  const linkList = nextLink?.closest("ul");
  linkList?.scrollTo({ left: nextLink.offsetLeft - (linkList.clientWidth - nextLink.offsetWidth) / 2 });
}
scenarioNav.addEventListener("click", (clickEvent) => {
  clickedLink = clickEvent.target.closest("a") ?? clickedLink;
  markLink();
});
for (const eventName of ["wheel", "touchmove", "keydown", "pointerdown"]) {
  addEventListener(eventName, () => (clickedLink = undefined), { passive: true });
}
addEventListener("scroll", markLink, { passive: true });
markLink();

const pictureDialog = document.querySelector("dialog");
document.querySelector("main").addEventListener("click", (clickEvent) => {
  const smallPicture = clickEvent.target.closest(".picture-button")?.querySelector("img");
  if (!smallPicture) return;
  const largePicture = pictureDialog.querySelector("img");
  largePicture.src = smallPicture.src;
  largePicture.alt = smallPicture.alt;
  pictureDialog.showModal();
});
pictureDialog.addEventListener("click", () => pictureDialog.close());
`;
