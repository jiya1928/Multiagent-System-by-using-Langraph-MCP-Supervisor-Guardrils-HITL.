let currentThreadId = null;
let latestAnswerMarkdown = "";

function setPrompt(text) {
  document.getElementById("userInput").value = text;
}

function setLoading(isLoading) {
  const sendBtn = document.getElementById("sendBtn");
  const btnText = document.getElementById("btnText");
  const btnLoader = document.getElementById("btnLoader");

  sendBtn.disabled = isLoading;

  if (isLoading) {
    btnText.classList.add("hidden");
    btnLoader.classList.remove("hidden");
  } else {
    btnText.classList.remove("hidden");
    btnLoader.classList.add("hidden");
  }
}

function showError(message) {
  const errorBox = document.getElementById("errorBox");
  errorBox.textContent = message;
  errorBox.classList.remove("hidden");
}

function hideError() {
  const errorBox = document.getElementById("errorBox");
  errorBox.classList.add("hidden");
  errorBox.textContent = "";
}

function showResult(data) {
  const resultSection = document.getElementById("resultSection");
  const resultContent = document.getElementById("resultContent");
  const resultTitle = document.getElementById("resultTitle");
  const threadInfo = document.getElementById("threadInfo");
  const approvalSection = document.getElementById("approvalSection");
  const approvalText = document.getElementById("approvalText");
  const selectedAgents = document.getElementById("selectedAgents");

  currentThreadId = data.thread_id;

  let answer = "";
  if (data.status === "awaiting_approval") {
    resultTitle.textContent = "Draft Itinerary - Review Needed";
    answer = data.itinerary || data.interrupt?.draft_itinerary || "";
    approvalText.textContent =
      data.approval_request || data.interrupt?.approval_request || "";
    selectedAgents.textContent = data.selected_agents?.length
      ? "Agents used: " + data.selected_agents.join(", ")
      : "";
    approvalSection.classList.remove("hidden");
  } else if (data.status === "blocked") {
    resultTitle.textContent = "Request Blocked";
    answer = data.final_answer || data.guardrail_reason || "";
    approvalSection.classList.add("hidden");
  } else {
    resultTitle.textContent = "Your Travel Plan";
    answer = data.final_answer || data.final_response || data.itinerary || "";
    approvalSection.classList.add("hidden");
  }

  latestAnswerMarkdown = answer;

  if (typeof marked !== "undefined") {
    resultContent.innerHTML = marked.parse(answer || "");
  } else {
    resultContent.textContent = answer;
  }

  threadInfo.textContent = `Thread ID: ${data.thread_id} | Status: ${data.status}`;
  resultSection.classList.remove("hidden");

  resultSection.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

async function sendMessage() {
  hideError();

  const input = document.getElementById("userInput");
  const message = input.value.trim();

  if (!message) {
    showError("Please enter your travel request first.");
    return;
  }

  setLoading(true);

  try {
    const response = await fetch("/api/travel", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: message,
        thread_id: null
      })
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.error || "Something went wrong.");
    }

    showResult(data);

  } catch (error) {
    showError(error.message || "Something went wrong.");
  } finally {
    setLoading(false);
  }
}

async function submitApproval(approved) {
  hideError();

  const feedback = document.getElementById("feedbackInput").value.trim();

  if (!approved && !feedback) {
    showError("Reject karne se pehle feedback likh, kya badalna hai.");
    return;
  }

  const approveBtn = document.getElementById("approveBtn");
  const rejectBtn = document.getElementById("rejectBtn");
  approveBtn.disabled = true;
  rejectBtn.disabled = true;
  approveBtn.textContent = approved ? "Finalizing..." : "Approve";
  rejectBtn.textContent = approved ? "Reject with feedback" : "Revising...";

  try {
    const response = await fetch("/api/travel/approve", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        thread_id: currentThreadId,
        approved: approved,
        feedback: feedback
      })
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.error || "Something went wrong.");
    }

    document.getElementById("feedbackInput").value = "";
    showResult(data);

  } catch (error) {
    showError(error.message || "Something went wrong.");
  } finally {
    approveBtn.disabled = false;
    rejectBtn.disabled = false;
    approveBtn.textContent = "Approve";
    rejectBtn.textContent = "Reject with feedback";
  }
}

function downloadPDF() {
  const pdfContent = document.getElementById("pdfContent");

  if (!latestAnswerMarkdown || !pdfContent) {
    showError("No travel plan available to download.");
    return;
  }

  const downloadBtn = document.querySelector(".download-btn");
  const oldText = downloadBtn.textContent;

  downloadBtn.textContent = "Preparing PDF...";
  downloadBtn.disabled = true;

  const options = {
    margin: 0.5,
    filename: "ai-travel-plan.pdf",
    image: {
      type: "jpeg",
      quality: 0.98
    },
    html2canvas: {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff"
    },
    jsPDF: {
      unit: "in",
      format: "a4",
      orientation: "portrait"
    }
  };

  html2pdf()
    .set(options)
    .from(pdfContent)
    .save()
    .then(() => {
      downloadBtn.textContent = oldText;
      downloadBtn.disabled = false;
    })
    .catch(() => {
      downloadBtn.textContent = oldText;
      downloadBtn.disabled = false;
      showError("Could not download PDF.");
    });
}

document.addEventListener("keydown", function (event) {
  if (event.ctrlKey && event.key === "Enter") {
    sendMessage();
  }
});