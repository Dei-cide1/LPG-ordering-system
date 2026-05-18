(function (global) {
  "use strict";

  function messageMeta(isError) {
    return isError
      ? { type: "danger", title: "Action Failed", icon: "!" }
      : { type: "success", title: "Success", icon: "✓" };
  }

  function setMessage(node, text, isError) {
    if (!text) {
      if (node) {
        node.className = "form-message d-none";
        node.textContent = "";
        node.innerHTML = "";
      }
      return;
    }

    // Show as toast instead of inline message
    if (typeof global.showToast === "function") {
      global.showToast(isError ? "error" : "success", text);
    }

    // Clear the node so it doesn't show inline messages anymore
    if (node) {
      node.className = "form-message d-none";
      node.textContent = "";
      node.innerHTML = "";
    }
  }

  function setLoading(button, isLoading, loadingText, defaultText) {
    if (!button) {
      return;
    }

    button.disabled = !!isLoading;
    button.textContent = isLoading ? loadingText : defaultText;
  }

  function isEmailFormatError(error) {
    var message = String((error && error.message) || "").toLowerCase();
    return (
      message.indexOf("invalid email") !== -1 ||
      message.indexOf("email format") !== -1
    );
  }

  function getActionErrorMessage(action, error) {
    var status = Number((error && error.status) || 0);
    var message = String((error && error.message) || "").toLowerCase();
    if (status === 0) {
      return "Unable to reach the server. Check your connection and try again.";
    }

    switch (String(action || "")) {
      case "login":
        if (status === 429) {
          return "Too many login attempts. Please wait 15 minutes and try again.";
        }

        if (status === 401 || status === 403) {
          if (message === "inactive") {
            return "This account is inactive. Please contact support.";
          } else {
            return "Login failed. Check your credentials and try again.";
          }
        }

        return "Unable to sign in right now. Please try again.";

      case "request-otp":
        if (status === 429) {
          return "Too many OTP requests. Please wait 15 minutes and try again.";
        }

        if (status === 409) {
          return "This email is already registered. Try logging in instead.";
        }

        if (status === 422 && isEmailFormatError(error)) {
          return "Enter a valid email address before requesting an OTP.";
        }

        return "Unable to request an OTP right now. Please try again.";

      case "request-password-reset-otp":
        if (status === 429) {
          return "Too many OTP requests. Please wait 15 minutes and try again.";
        }

        if (status === 404) {
          return "No account found with that email address.";
        }

        if (status === 422 && isEmailFormatError(error)) {
          return "Enter a valid email address before requesting an OTP.";
        }

        return "Unable to request a password reset OTP right now. Please try again.";

      case "register":
        if (status === 429) {
          return "Too many registration attempts. Please wait 15 minutes and try again.";
        }

        if (status === 409) {
          return "This email cannot be used for a new account.";
        }

        if (status === 422) {
          return (error && error.message) ? error.message : "Unable to create the account. Check the OTP and required fields, then try again.";
        }

        if (status === 403) {
          return "This registration action is not allowed.";
        }

        return "Unable to create the account right now. Please try again.";

      case "reset-password":
        if (status === 429) {
          return "Too many password reset attempts. Please wait 15 minutes and try again.";
        }

        if (status === 401) {
          return "Invalid or expired OTP. Please request a new OTP and try again.";
        }

        if (status === 404) {
          return "No account found with that email address.";
        }

        if (status === 422) {
          return (error && error.message) ? error.message : "Unable to reset the password. Check the OTP and required fields, then try again.";
        }

        if (status === 403) {
          return "This password reset action is not allowed.";
        }

        return "Unable to reset the password right now. Please try again.";

      default:
        return "Request failed. Please try again.";
    }
  }

  global.AuthPagesUI = {
    setMessage: setMessage,
    setLoading: setLoading,
    getActionErrorMessage: getActionErrorMessage,
    isEmailFormatError: isEmailFormatError,
  };
})(window);
