// External dependencies
const express = require("express");

const router = express.Router();

// Add your routes here - above the module.exports line

const organisationEvidenceTypes = {
  "employers-liability": { name: "Employers' liability insurance", category: "Insurance" },
  "professional-indemnity": { name: "Professional indemnity insurance", category: "Insurance" },
  "modern-slavery": { name: "Modern Slavery statement", category: "Governance" },
  "financial-accounts": { name: "Financial accounts or statements", category: "Financial assurance" },
  "information-security": { name: "Information security policy", category: "Information governance and cyber security" },
  "carbon-reduction": { name: "Carbon Reduction Plan", category: "Sustainability" },
  "other": { name: "Other organisation assurance evidence", category: "Other organisation assurance evidence" }
};
const organisationBase = "/prototypes/ur_prototypes/ver_3/supplier/";

router.post("/prototypes/ur_prototypes/ver_3/supplier/choose-organisation-evidence", function (req, res) {
  const data = req.session.data;
  let destination = "add-assurance-evidence";
  if (req.body.evidenceType === "public-liability") {
    destination = data.publicLiabilityAdded === "true" ? "public-liability-insurance-details" : "add-public-liability-insurance";
  } else if (req.body.evidenceType === "iso-9001") {
    destination = data.iso9001Added === "true" ? "iso9001-details" : "iso9001-manual-upload";
  } else if (Object.hasOwn(organisationEvidenceTypes, req.body.evidenceType)) {
    const type = req.body.evidenceType;
    const records = Array.isArray(data.organisationEvidenceRecords) ? data.organisationEvidenceRecords : [];
    const existing = type === "other" ? null : records.find(record => record.type === type);
    if (existing) return res.redirect(organisationBase + "organisation-evidence-details/" + existing.id);
    data.organisationEvidenceType = type;
    data.organisationEvidenceName = organisationEvidenceTypes[type].name;
    data.organisationEvidenceDescription = "";
    data.organisationEvidenceAccess = "";
    destination = "add-organisation-evidence";
  }
  res.redirect(organisationBase + destination);
});

const multiOrganisationBase = organisationBase + "manage-assurance-information/organisation/";
const multiOrganisationTypes = { "public-liability": { name: "Public liability insurance", category: "Insurance" }, "iso-9001": { name: "ISO 9001 certification", category: "Quality assurance" }, ...organisationEvidenceTypes };
const multiEvidenceExisting = (data, type) => type === "public-liability" ? data.publicLiabilityAdded === "true" : type === "iso-9001" ? data.iso9001Added === "true" : type !== "other" && (data.organisationEvidenceRecords || []).some(record => record.type === type);
router.post(organisationBase + "choose-multiple-organisation-evidence", function (req, res) {
  const selected = Array.isArray(req.body.multiEvidenceTypes) ? req.body.multiEvidenceTypes : req.body.multiEvidenceTypes ? [req.body.multiEvidenceTypes] : [];
  // The prototype kit adds an _unchecked marker for every checkbox on submission.
  const unique = [...new Set(selected.filter(value => value !== "_unchecked"))];
  req.session.data.multiOrganisationSelectionAttempt = unique.filter(type => typeof type === "string" && Object.hasOwn(multiOrganisationTypes, type));
  if (!unique.length || unique.some(type => typeof type !== "string" || !Object.hasOwn(multiOrganisationTypes, type) || multiEvidenceExisting(req.session.data, type))) {
    req.flash("multiOrganisationError", unique.length ? "Select evidence that has not already been added." : "Select at least one evidence type.");
    return res.redirect(multiOrganisationBase + "add-assurance-evidence");
  }
  req.session.data.multiOrganisationSelection = unique;
  delete req.session.data.multiOrganisationSelectionAttempt;
  req.session.data.multiOrganisationDraft = [];
  res.redirect(multiOrganisationBase + "multiple-evidence-details");
});
router.post(organisationBase + "review-multiple-organisation-evidence", function (req, res) {
  const data = req.session.data;
  const selected = data.multiOrganisationSelection;
  if (!Array.isArray(selected) || !selected.length || selected.some(type => !Object.hasOwn(multiOrganisationTypes, type) || multiEvidenceExisting(data, type))) {
    req.flash("multiOrganisationError", "Choose evidence that has not already been added."); return res.redirect(multiOrganisationBase + "add-assurance-evidence");
  }
  const clean = value => String(value || "").trim().replace(/\s+/g, " ").slice(0, 150);
  const draft = selected.map(type => ({ type, name: type === "other" ? (clean(req.body["name_" + type]) || multiOrganisationTypes[type].name) : multiOrganisationTypes[type].name, description: clean(req.body["description_" + type]), access: req.body["access_" + type] || "", insurer: clean(req.body["insurer_" + type]), policy: clean(req.body["policy_" + type]), cover: clean(req.body["cover_" + type]), startDay: clean(req.body["startDay_" + type]), startMonth: clean(req.body["startMonth_" + type]), startYear: clean(req.body["startYear_" + type]), expiryDay: clean(req.body["expiryDay_" + type]), expiryMonth: clean(req.body["expiryMonth_" + type]), expiryYear: clean(req.body["expiryYear_" + type]), body: clean(req.body["body_" + type]), number: clean(req.body["number_" + type]) }));
  data.multiOrganisationDraft = draft;
  const names = (data.organisationEvidenceRecords || []).map(record => record.name.toLocaleLowerCase("en-GB"));
  const reserved = ["Public liability insurance", "ISO 9001", ...Object.values(multiOrganisationTypes).filter(item => item.name !== "Other organisation assurance evidence").map(item => item.name)].map(value => value.toLocaleLowerCase("en-GB"));
  if (draft.some(item => (item.access && !["available", "request"].includes(item.access)) || (item.type === "other" && (names.includes(item.name.toLocaleLowerCase("en-GB")) || reserved.includes(item.name.toLocaleLowerCase("en-GB")))))) {
    req.flash("multiOrganisationError", "Enter a unique name for other evidence and choose sharing permissions for each item."); return res.redirect(multiOrganisationBase + "multiple-evidence-details");
  }
  res.redirect(multiOrganisationBase + "multiple-evidence-review");
});
router.post(organisationBase + "save-multiple-organisation-evidence", function (req, res) {
  const data = req.session.data;
  const draft = data.multiOrganisationDraft;
  if (!Array.isArray(draft) || !draft.length || draft.some(item => !Object.hasOwn(multiOrganisationTypes, item.type) || multiEvidenceExisting(data, item.type) || (item.access && !["available", "request"].includes(item.access)))) {
    req.flash("multiOrganisationError", "Evidence has already been added or your selections have changed. Choose your evidence again."); return res.redirect(multiOrganisationBase + "add-assurance-evidence");
  }
  const records = Array.isArray(data.organisationEvidenceRecords) ? data.organisationEvidenceRecords : [];
  if (draft.some(item => item.type === "other" && records.some(record => record.name.toLocaleLowerCase("en-GB") === item.name.toLocaleLowerCase("en-GB")))) {
    req.flash("multiOrganisationError", "Evidence with this name has already been added."); return res.redirect(multiOrganisationBase + "multiple-evidence-details");
  }
  for (const item of draft) {
    if (item.type === "public-liability") { data.publicLiabilityAdded = "true"; data.insurerName = item.insurer; data.policyNumber = item.policy; data.levelOfCover = item.cover; for (const field of ["startDay", "startMonth", "startYear", "expiryDay", "expiryMonth", "expiryYear"]) data[field] = item[field]; data.publicLiabilityAccess = item.access; data.evidenceAccess = item.access; }
    else if (item.type === "iso-9001") { data.iso9001Added = "true"; data.iso9001SavedBody = item.body; data.iso9001SavedNumber = item.number; data.iso9001SavedAccess = item.access; }
    else records.push({ id: require("crypto").randomUUID(), type: item.type, name: item.name, category: multiOrganisationTypes[item.type].category, description: item.description, access: item.access });
  }
  data.organisationEvidenceRecords = records;
  delete data.multiOrganisationSelection; delete data.multiOrganisationDraft;
  req.flash("organisationEvidenceAdded", "true");
  res.redirect(organisationBase + "organisation-information");
});

router.post(organisationBase + "save-organisation-evidence", function (req, res) {
  const data = req.session.data;
  const type = data.organisationEvidenceType;
  const config = organisationEvidenceTypes[type];
  if (!config || !["available", "request"].includes(data.organisationEvidenceAccess)) {
    return res.redirect(organisationBase + "add-organisation-evidence");
  }
  const name = type === "other" ? String(data.organisationEvidenceName || "").trim().replace(/\s+/g, " ") : config.name;
  if (!name || name.length > 150) {
    req.flash("organisationEvidenceError", "Enter an evidence name of 150 characters or fewer.");
    return res.redirect(organisationBase + "add-organisation-evidence");
  }
  const records = Array.isArray(data.organisationEvidenceRecords) ? data.organisationEvidenceRecords : [];
  const normalise = value => value.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-GB");
  const reserved = ["Public liability insurance", "ISO 9001 certification", "ISO 9001", ...Object.entries(organisationEvidenceTypes).filter(([key]) => key !== "other").map(([, value]) => value.name)];
  const isDuplicate = records.some(record => (type !== "other" && record.type === type) || normalise(record.name) === normalise(name)) || (type === "other" && reserved.some(value => normalise(value) === normalise(name)));
  if (isDuplicate) {
    req.flash("organisationEvidenceError", "Evidence with this name has already been added or has its own evidence type. Choose another name or view the existing evidence.");
    return res.redirect(organisationBase + "add-organisation-evidence");
  }
  records.push({ id: require("crypto").randomUUID(), type, name, category: config.category, description: String(data.organisationEvidenceDescription || "").trim(), access: data.organisationEvidenceAccess });
  data.organisationEvidenceRecords = records;
  data.organisationEvidenceType = "";
  req.flash("organisationEvidenceAdded", "true");
  res.redirect(organisationBase + "organisation-information");
});

router.get([organisationBase + "organisation-evidence-details/:id", organisationBase + "manage-assurance-information/organisation/organisation-evidence-details/:id"], function (req, res) {
  const records = Array.isArray(req.session.data.organisationEvidenceRecords) ? req.session.data.organisationEvidenceRecords : [];
  const record = records.find(item => item.id === req.params.id);
  if (!record) return res.status(404).render("404");
  res.render("prototypes/ur_prototypes/ver_3/supplier/manage-assurance-information/organisation/organisation-evidence-details", { record });
});

router.post("/prototypes/ur_prototypes/ver_3/supplier/confirm-public-liability-insurance", function (req, res) {
  req.session.data.publicLiabilityAdded = "true";
  req.flash("publicLiabilityAdded", "true");
  res.redirect("/prototypes/ur_prototypes/ver_3/supplier/organisation-information");
});

router.post("/prototypes/ur_prototypes/ver_3/supplier/confirm-iso9001", function (req, res) {
  req.session.data.iso9001Added = "true";
  req.session.data.iso9001SavedBody = req.session.data.iso9001ManualBody || "";
  req.session.data.iso9001SavedNumber = req.session.data.iso9001ManualNumber || "";
  req.flash("iso9001Added", "true");
  res.redirect("/prototypes/ur_prototypes/ver_3/supplier/organisation-information");
});

router.post("/prototypes/ur_prototypes/ver_3/supplier/choose-product-evidence", function (req, res) {
  const destinations = { dtac: "manage-assurance-information/product/evidence/dtac/" + (req.session.data.simpleProductEvidence?.dtac ? "details" : "add"), hazard: "manage-assurance-information/product/evidence/hazard/" + (req.session.data.simpleProductEvidence?.hazard ? "details" : "add"), other: "manage-assurance-information/product/evidence/other/" + (req.session.data.simpleProductEvidence?.other ? "details" : "add"), paq: "add-paq", clinical: "add-clinical-safety", penetration: req.session.data.penetrationAdded === "true" ? "penetration-testing-details" : "add-penetration-testing" };
  const destination = destinations[req.session.data.productEvidenceType] || "add-product-assurance-evidence";
  res.redirect("/prototypes/ur_prototypes/ver_3/supplier/" + destination);
});

router.post("/prototypes/ur_prototypes/ver_3/supplier/save-paq", function (req, res) {
  const data = req.session.data;
  data.paqVersion = "3.1.4";
  for (const field of ["Version", "Day", "Month", "Year", "Additional", "Access"]) {
    data["paqSaved" + field] = data["paq" + field] || "";
  }
  data.paqAdded = "true";
  // An empty snapshot can come from visiting the request before adding the PAQ.
  // Once a response exists or evidence has been captured, keep the assessment snapshot unchanged.
  if (data.worthingtonEvidenceSnapshot && !data.worthingtonEvidenceSnapshot.added && !data.worthingtonDeploymentResponse && !data.worthingtonClarificationResponse) {
    data.worthingtonEvidenceSnapshot = { added: true, access: data.paqSavedAccess || "", version: data.paqSavedVersion || "" };
  }
  req.flash("paqAdded", "true");
  res.redirect("/prototypes/ur_prototypes/ver_3/supplier/product-assurance-information");
});

router.post("/prototypes/ur_prototypes/ver_3/supplier/choose-clinical-sharing", function (req, res) {
  const data = req.session.data;
  const access = req.body.clinicalAccess;
  const location = req.body.clinicalDocumentHeld;
  if (!["available", "request"].includes(access)) {
    req.flash("clinicalError", "Select how you would like to share this evidence.");
    return res.redirect(organisationBase + "add-clinical-safety");
  }
  if (access === "request" && !["service", "supplier"].includes(location)) {
    data.clinicalDocumentHeld = "";
    req.flash("clinicalError", "Select where the full report will be held.");
    return res.redirect(organisationBase + "add-clinical-safety");
  }
  data.clinicalAccess = access;
  data.clinicalDocumentHeld = access === "available" ? "service" : location;
  data.clinicalSummary = access === "request" ? (req.body.clinicalSummary || "") : "";
  res.redirect(organisationBase + "check-clinical-safety");
});

router.post("/prototypes/ur_prototypes/ver_3/supplier/choose-clinical-location", function (req, res) {
  const data = req.session.data;
  if (data.clinicalAccess !== "request" || !["service", "supplier"].includes(req.body.clinicalDocumentHeld)) {
    return res.redirect(organisationBase + "clinical-safety-location");
  }
  res.redirect(organisationBase + (req.body.clinicalDocumentHeld === "service" ? "clinical-safety-document" : "check-clinical-safety"));
});

router.post("/prototypes/ur_prototypes/ver_3/supplier/save-clinical-safety", function (req, res) {
  const data = req.session.data;
  const valid = (data.clinicalAccess === "available" && data.clinicalDocumentHeld === "service") ||
    (data.clinicalAccess === "request" && ["service", "supplier"].includes(data.clinicalDocumentHeld));
  if (!valid) return res.redirect(organisationBase + "add-clinical-safety");
  data.clinicalSavedAccess = data.clinicalAccess;
  data.clinicalSavedDocumentHeld = data.clinicalDocumentHeld;
  data.clinicalSavedSummary = data.clinicalAccess === "request" ? (data.clinicalSummary || "") : "";
  data.clinicalSafetyAdded = "true";
  req.flash("clinicalSafetyAdded", "true");
  res.redirect(organisationBase + "product-assurance-information");
});

router.post(organisationBase + "choose-penetration-sharing", function (req, res) {
  const data = req.session.data;
  if (data.penetrationAdded === "true") return res.redirect(organisationBase + "penetration-testing-details");
  const access = req.body.penetrationAccess;
  const location = req.body.penetrationLocation;
  if (!["available", "request"].includes(access) || (access === "request" && !["service", "supplier"].includes(location))) {
    req.flash("penetrationError", "Select sharing permissions and where the report will be held.");
    return res.redirect(organisationBase + "add-penetration-testing");
  }
  data.penetrationAccess = access;
  data.penetrationLocation = access === "available" ? "service" : location;
  data.penetrationSummary = access === "request" ? String(req.body.penetrationSummary || "").trim() : "";
  res.redirect(organisationBase + "check-penetration-testing");
});

router.post(organisationBase + "choose-penetration-location", function (req, res) {
  const data = req.session.data;
  if (data.penetrationAdded === "true") return res.redirect(organisationBase + "penetration-testing-details");
  if (data.penetrationAccess !== "request" || !["service", "supplier"].includes(req.body.penetrationLocation)) return res.redirect(organisationBase + "penetration-testing-location");
  res.redirect(organisationBase + (req.body.penetrationLocation === "service" ? "penetration-testing-document" : "check-penetration-testing"));
});

router.post(organisationBase + "save-penetration-testing", function (req, res) {
  const data = req.session.data;
  if (data.penetrationAdded === "true") return res.redirect(organisationBase + "penetration-testing-details");
  const validChoice = (data.penetrationAccess === "available" && data.penetrationLocation === "service") || (data.penetrationAccess === "request" && ["service", "supplier"].includes(data.penetrationLocation));
  const day = Number(data.penetrationDay), month = Number(data.penetrationMonth), year = Number(data.penetrationYear);
  const date = new Date(Date.UTC(year, month - 1, day));
  const validDate = /^\d{1,2}$/.test(data.penetrationDay || "") && /^\d{1,2}$/.test(data.penetrationMonth || "") && /^\d{4}$/.test(data.penetrationYear || "") && year >= 1000 && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  if (!validChoice || !validDate || !String(data.penetrationScope || "").trim()) {
    req.flash("penetrationError", "Enter a valid report date, product version or scope, and sharing choice.");
    return res.redirect(organisationBase + "add-penetration-testing");
  }
  for (const field of ["Day", "Month", "Year", "Scope", "Access", "Location"]) data["penetrationSaved" + field] = data["penetration" + field];
  data.penetrationSavedSummary = data.penetrationAccess === "request" ? (data.penetrationSummary || "") : "";
  data.penetrationAdded = "true";
  req.flash("penetrationAdded", "true");
  res.redirect(organisationBase + "product-assurance-information");
});

// Capture the evidence state when each assessment is first opened.
router.use((req, res, next) => {
  if (req.method !== "GET") return next();
  const data = req.session.data;
  const path = req.path.replace(/\.html$/, "");
  if (path === organisationBase + "respond-to-assurance-request/request-paq-details" && !data.worthingtonEvidenceSnapshot) {
    data.worthingtonEvidenceSnapshot = { added: data.paqAdded === "true", access: data.paqAdded === "true" ? data.paqSavedAccess || "" : "", version: data.paqAdded === "true" ? data.paqSavedVersion || "" : "" };
  }
  if (["request-clinical-details", "respond-to-clinical-safety-access", "check-clinical-access-response"].some(page => path === organisationBase + "respond-to-assurance-request/" + page) && !data.northshireEvidenceSnapshot) {
    data.northshireEvidenceSnapshot = { added: data.clinicalSafetyAdded === "true", access: data.clinicalSafetyAdded === "true" ? data.clinicalSavedAccess || "" : "", productVersion: data.clinicalSafetyAdded === "true" ? "3.1.4" : "", location: data.clinicalSafetyAdded === "true" ? data.clinicalSavedDocumentHeld || "" : "" };
  }
  if (res.locals.data) {
    res.locals.data.worthingtonEvidenceSnapshot = data.worthingtonEvidenceSnapshot;
    res.locals.data.northshireEvidenceSnapshot = data.northshireEvidenceSnapshot;
  }
  next();
});

const simpleProductTypes = { dtac: "DTAC", hazard: "Hazard Log", other: "Other product assurance evidence" };
const simpleProductBase = organisationBase + "manage-assurance-information/product/evidence/";
router.get(simpleProductBase + ":type/:step", function (req, res) {
  const name = simpleProductTypes[req.params.type];
  if (!name || !["add", "check", "details"].includes(req.params.step)) return res.status(404).send("Not found");
  res.render("prototypes/ur_prototypes/ver_3/supplier/manage-assurance-information/product/simple-evidence", { evidenceType: req.params.type, evidenceName: name, evidenceStep: req.params.step });
});
router.post(simpleProductBase + ":type/review", function (req, res) {
  const type = req.params.type;
  const data = req.session.data;
  if (!simpleProductTypes[type]) return res.status(404).send("Not found");
  data.simpleProductEvidence ||= {};
  if (data.simpleProductEvidence[type]) return res.redirect(simpleProductBase + type + "/details");
  const access = req.body.simpleEvidenceAccess;
  const location = req.body.simpleEvidenceLocation;
  const parts = ["Day", "Month", "Year"].map(part => String(req.body["simpleEvidence" + part] || "").trim());
  if (!["available", "request"].includes(access)) { req.flash("simpleEvidenceError", "Select how you would like to share this evidence."); return res.redirect(simpleProductBase + type + "/add"); }
  if (type === "hazard" && access === "request" && !["service", "supplier"].includes(location)) { req.flash("simpleEvidenceError", "Select where the Hazard Log will be held."); return res.redirect(simpleProductBase + type + "/add"); }
  if (type === "dtac" && parts.some(Boolean)) {
    const [day, month, year] = parts.map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (!/^\d{1,2}$/.test(parts[0]) || !/^\d{1,2}$/.test(parts[1]) || !/^\d{4}$/.test(parts[2]) || year < 1000 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) { req.flash("simpleEvidenceError", "Enter a valid DTAC completion date."); return res.redirect(simpleProductBase + type + "/add"); }
  }
  const date = type === "dtac" ? (parts.some(Boolean) ? parts.join("/") : "") : String(req.body.simpleEvidenceDate || "").trim().slice(0, 100);
  data.simpleEvidenceDraft = { type, access, date, version: "3.1.4", ...(type === "other" ? { name: String(req.body.simpleEvidenceName || "").trim().slice(0, 150) || "Other product assurance evidence" } : {}), ...(type === "dtac" ? { dateParts: parts } : type === "hazard" ? { location: access === "request" ? location : "service" } : {}) };
  res.redirect(simpleProductBase + type + "/check");
});
router.post(simpleProductBase + ":type/save", function (req, res) {
  const type = req.params.type;
  const data = req.session.data;
  if (!simpleProductTypes[type]) return res.status(404).send("Not found");
  data.simpleProductEvidence ||= {};
  if (!data.simpleProductEvidence[type]) {
    if (!data.simpleEvidenceDraft || data.simpleEvidenceDraft.type !== type) return res.redirect(simpleProductBase + type + "/add");
    data.simpleProductEvidence[type] = { ...data.simpleEvidenceDraft };
    delete data.simpleEvidenceDraft;
  }
  res.redirect(organisationBase + "product-assurance-information");
});

const clarificationBase = organisationBase + "respond-to-clarification-request/";
router.post(clarificationBase + "activate-scenario", function (req, res) {
  const data = req.session.data;
  if (!data.worthingtonDeploymentResponse) data.worthingtonDeploymentResponse = { answer: "The product connects to local systems through a secure network interface.", recipient: "Greater Worthington and Bryce Trust", product: "Moustache Health Monitor", productVersion: "3.1.4", scope: "This assessment only" };
  data.worthingtonClarificationScenario = "active";
  res.redirect(organisationBase + "start");
});
router.post(clarificationBase + "reset-supplier", function (req, res) {
  const data = req.session.data;
  const names = ["publicLiabilityAdded", "publicLiabilityAccess", "evidenceAccess", "insurerName", "policyNumber", "levelOfCover", "startDay", "startMonth", "startYear", "expiryDay", "expiryMonth", "expiryYear", "noExpiryReminders", "insuranceFile", "additionalInformation", "evidenceType", "productEvidenceType", "problem", "clinicalAccessFile", "clinicalAccessMessage", "worthingtonDeploymentAnswer", "clarificationAnswer", "clarificationChoice", "clarificationFilename", "clarificationMessage", "simpleEvidenceAccess", "simpleEvidenceName", "simpleEvidenceDate", "simpleEvidenceDay", "simpleEvidenceMonth", "simpleEvidenceYear", "simpleEvidenceLocation", "simpleEvidenceDraft", "simpleProductEvidence", "multiEvidenceTypes", "multiOrganisationSelection", "multiOrganisationSelectionAttempt", "multiOrganisationDraft"];
  for (const key of Object.keys(data)) {
    if (names.includes(key) || /^(paq|iso9001|organisationEvidence|clinicalSafety|clinicalSaved|clinicalAccess|clinicalDocumentHeld|clinicalSummary|penetration|worthingtonPaq|worthingtonDeployment|worthingtonClarification|worthingtonEvidenceSnapshot|northshireClinical|northshireAccess|northshireEvidenceSnapshot)/.test(key) || /^(name|description|access|insurer|policy|cover|startDay|startMonth|startYear|expiryDay|expiryMonth|expiryYear|body|number)_(public-liability|iso-9001|employers-liability|professional-indemnity|modern-slavery|financial-accounts|information-security|carbon-reduction|other)$/.test(key)) delete data[key];
  }
  for (const key of ["publicLiabilityAdded", "iso9001Added", "organisationEvidenceAdded", "organisationEvidenceError", "paqAdded", "clinicalSafetyAdded", "clinicalError", "penetrationAdded", "penetrationError", "worthingtonPaqError", "worthingtonDeploymentError", "worthingtonPaqResponseSubmitted", "northshireClinicalResponseSubmitted", "northshireAccessError", "worthingtonClarificationSubmitted", "clarificationError", "multiOrganisationError"]) req.flash(key);
  res.redirect(clarificationBase + "research-scenario");
});
router.post(clarificationBase + "review-response", function (req, res) {
  const data = req.session.data;
  if (data.worthingtonClarificationResponse) return res.redirect(clarificationBase + "clarification-details");
  const choice = req.body.clarificationChoice;
  const answer = String(req.body.clarificationAnswer || "").trim().slice(0, 5000);
  const message = String(req.body.clarificationMessage || "").trim().slice(0, 5000);
  const filename = String(req.body.clarificationFilename || "").replace(/^.*[\\/]/, "").slice(0, 255);
  if (!["answer", "updated"].includes(choice) || (choice === "answer" && !answer)) {
    req.flash("clarificationError", choice === "answer" ? "Enter your response." : "Select how you would like to respond.");
    return res.redirect(clarificationBase + "respond-to-clarification");
  }
  data.worthingtonClarificationDraft = { choice, answer: choice === "answer" ? answer : "", message: choice === "updated" ? message : "", filename: choice === "updated" ? filename : "" };
  res.redirect(clarificationBase + "check-clarification-response");
});
router.post(clarificationBase + "send-response", function (req, res) {
  const data = req.session.data;
  if (data.worthingtonClarificationResponse) return res.redirect(organisationBase + "start");
  const draft = data.worthingtonClarificationDraft;
  if (!draft || !["answer", "updated"].includes(draft.choice) || (draft.choice === "answer" && !draft.answer)) return res.redirect(clarificationBase + "respond-to-clarification");
  data.worthingtonClarificationResponse = { ...draft, relatedResponse: "deployment", organisation: "Greater Worthington and Bryce Trust", assessmentOnly: true, simulated: true };
  req.flash("worthingtonClarificationSubmitted", "true");
  res.redirect(organisationBase + "start");
});

const paqRequestBase = organisationBase + "respond-to-assurance-request/";
router.post(paqRequestBase + "review-paq-response", function (req, res) {
  const data = req.session.data;
  if (data.worthingtonDeploymentResponse) return res.redirect(paqRequestBase + "request-paq-details");
  const answer = String(req.body.worthingtonDeploymentAnswer || "").trim().slice(0, 5000);
  data.worthingtonDeploymentDraft = answer;
  const sharingChoice = Array.isArray(req.body.worthingtonDeploymentShare) ? req.body.worthingtonDeploymentShare : [req.body.worthingtonDeploymentShare];
  data.worthingtonDeploymentShareDraft = sharingChoice.includes("yes");
  if (!answer) {
    req.flash("worthingtonDeploymentError", "Enter your response to the deployment question.");
    return res.redirect(paqRequestBase + "provide-paq");
  }
  res.redirect(paqRequestBase + "check-paq-response");
});
router.post(paqRequestBase + "send-paq-response", function (req, res) {
  const data = req.session.data;
  if (data.worthingtonDeploymentResponse) return res.redirect(organisationBase + "start");
  const answer = String(data.worthingtonDeploymentDraft || "").trim();
  if (!answer) return res.redirect(paqRequestBase + "provide-paq");
  data.worthingtonDeploymentResponse = { answer, shareWithOtherNhsOrganisations: data.worthingtonDeploymentShareDraft === true, recipient: "Greater Worthington and Bryce Trust", product: "Moustache Health Monitor", productVersion: "3.1.4", scope: "This assessment only", submittedDate: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" }).format(new Date()) };
  req.flash("worthingtonPaqResponseSubmitted", "true");
  res.redirect(organisationBase + "start");
});

const clinicalRequestBase = organisationBase + "respond-to-assurance-request/";
router.post(clinicalRequestBase + "check-clinical-access-response", function (req, res) {
  const data = req.session.data;
  if (data.northshireClinicalSafetyAccessResponded === "true") return res.redirect(clinicalRequestBase + "request-clinical-details");
  if (!["yes", "no"].includes(req.body.northshireShareChoice)) {
    req.flash("northshireAccessError", "Select whether you want to grant access to the report.");
    return res.redirect(clinicalRequestBase + "respond-to-clinical-safety-access");
  }
  data.northshireAccessDraft = { choice: req.body.northshireShareChoice, message: String(req.body.clinicalAccessMessage || "").trim().slice(0, 5000) };
  res.redirect(clinicalRequestBase + "check-clinical-access-response");
});
router.post(organisationBase + "respond-to-assurance-request/submit-clinical-access-response", function (req, res) {
  const data = req.session.data;
  if (data.northshireClinicalSafetyAccessResponded !== "true") {
    const draft = data.northshireAccessDraft;
    if (!draft || !["yes", "no"].includes(draft.choice)) return res.redirect(clinicalRequestBase + "respond-to-clinical-safety-access");
    data.northshireClinicalSafetyAccessResponse = {
      message: draft.message || "",
      evidence: "Clinical Safety Case Report",
      product: "Moustache Health Monitor",
      recipient: "Northshire NHS Trust",
      scope: "This assessment only",
      action: draft.choice === "no" ? "decline" : "share-existing",
      location: (data.northshireEvidenceSnapshot || {}).location || "",
      submittedDate: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" }).format(new Date()),
      simulated: true
    };
    data.northshireClinicalSafetyAccessResponded = "true";
    req.flash("northshireClinicalResponseSubmitted", "true");
  }
  res.redirect(organisationBase + "start");
});

router.post("/additional-request-choice", function (req, res) {
  const choice = req.session.data.additionalAssurance;
  console.log(`choice is ${choice}`);

  if (choice === "uploadFile") {
    console.log(`choice is ${choice}...redirecting`);
    res.redirect("/prototypes/ur_prototypes/ver_2/trust/request_additional_assurance/upload_file/submit_question_files");
  }
  else if (choice === "Add questions individually") {
    console.log(`choice is ${choice}...redirecting`);
    res.redirect("/prototypes/ur_prototypes/ver_2/trust/request_additional_assurance/ask_individual_questions/question_wizard");
  }
    else if (choice === "questionBank") {
    console.log(`choice is ${choice}...redirecting`);
    res.redirect("/prototypes/ur_prototypes/ver_2/trust/request_additional_assurance/question_bank/question_bank");
  }
});

router.post(
  "/journeys/trust/ver_2/supplier_search_result",
  function (req, res) {
    const data = req.session.data;

    // convert the answer from a string into a number
    const supplierSearchField = data.supplierSearch;
    const deviceSearchField = data.deviceSearch;
    console.log(supplierSearchField);
    console.log(deviceSearchField);

    //If both fields have text
    if (supplierSearchField && deviceSearchField) {
      res.redirect("./search_supplier_and_device");
    }

    //If searching by device
    else if (!supplierSearchField && deviceSearchField) {
      res.redirect("./search_for_device");
    }
  },
);

router.use(
  "/journeys/supplier/respond-to-assurance-request/version-1",
  require("./routes/supplier-assurance"),
);

router.use(
  "/journeys/supplier/manage-assurance-information/version-1",
  require("./routes/supplier-product-assurance"),
);

router.use("/marias-suggestions", require("./routes/marias-suggestions"));

// Compatibility for existing supplier template URLs and form submissions.
const supplierTemplateLocations = {
  'organisation-information': 'manage-assurance-information/organisation',
  'cyber-essentials': 'manage-assurance-information/organisation',
  'report-problem': 'manage-assurance-information/organisation',
  'add-assurance-evidence': 'manage-assurance-information/organisation',
  'add-organisation-evidence': 'manage-assurance-information/organisation',
  'organisation-evidence-details': 'manage-assurance-information/organisation',
  'add-public-liability-insurance': 'manage-assurance-information/organisation',
  'public-liability-insurance-details': 'manage-assurance-information/organisation',
  'evidence-access': 'manage-assurance-information/organisation',
  'check-public-liability-insurance': 'manage-assurance-information/organisation',
  'iso9001-manual-upload': 'manage-assurance-information/organisation',
  'check-iso9001': 'manage-assurance-information/organisation',
  'iso9001-details': 'manage-assurance-information/organisation',
  'products': 'manage-assurance-information/product',
  'product-connect': 'manage-assurance-information/product',
  'product-assurance-information': 'manage-assurance-information/product',
  'add-product-assurance-evidence': 'manage-assurance-information/product',
  'product-evidence-unavailable': 'manage-assurance-information/product',
  'dtac-details': 'manage-assurance-information/product',
  'add-paq': 'manage-assurance-information/product',
  'paq-evidence-access': 'manage-assurance-information/product',
  'check-paq': 'manage-assurance-information/product',
  'paq-details': 'manage-assurance-information/product',
  'add-clinical-safety': 'manage-assurance-information/product',
  'check-clinical-safety': 'manage-assurance-information/product',
  'clinical-safety-details': 'manage-assurance-information/product',
  'add-penetration-testing': 'manage-assurance-information/product',
  'penetration-testing-location': 'manage-assurance-information/product',
  'penetration-testing-document': 'manage-assurance-information/product',
  'check-penetration-testing': 'manage-assurance-information/product',
  'penetration-testing-details': 'manage-assurance-information/product',
  'clinical-safety-document': 'legacy',
  'clinical-safety-location': 'legacy',
  'iso9001-manual-confirmation': 'legacy',
  'iso9001-no-record': 'legacy',
  'iso9001-review': 'legacy',
  'request-paq-details': 'respond-to-assurance-request'
};
router.use((req, res, next) => {
  const prefix = organisationBase;
  if (!req.path.startsWith(prefix)) return next();
  const relative = req.path.slice(prefix.length);
  const match = relative.match(/^([a-z0-9-]+)(\.html)?$/);
  if (!match || !Object.hasOwn(supplierTemplateLocations, match[1])) return next();
  const target = prefix + supplierTemplateLocations[match[1]] + "/" + match[1] + (match[2] || "");
  const query = req.originalUrl.includes("?") ? req.originalUrl.slice(req.originalUrl.indexOf("?")) : "";
  return res.redirect(req.method === "GET" || req.method === "HEAD" ? 302 : 307, target + query);
});

module.exports = router;
