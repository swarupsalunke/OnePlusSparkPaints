import axios from "axios";
import { API_BASE_URL } from "../config/api";

const API_URL = `${API_BASE_URL.replace(/\/+$/, "")}/api/auth`;

export const loginUser = async (loginData) => {
  const response = await axios.post(`${API_URL}/login`, loginData);

  return response.data;
};

export const registerAccount = async (registrationData) => {
  const response = await axios.post(`${API_URL}/register`, registrationData);
  return response.data;
};

export const getRegistrationChannels = async (type) => {
  const response = await axios.get(`${API_URL}/registration-channels`, {
    params: { type },
  });
  return response.data;
};

export const sendPasswordResetOtp = async (identifier) => {
  const response = await axios.post(`${API_URL}/forgot-password/send-otp`, {
    identifier,
  });

  return response.data;
};

export const verifyPasswordResetOtp = async (identifier, otp) => {
  const response = await axios.post(`${API_URL}/forgot-password/verify-otp`, {
    identifier,
    otp,
  });

  return response.data;
};

export const resetPassword = async (passwordData) => {
  const response = await axios.post(
    `${API_URL}/forgot-password/reset`,
    passwordData
  );

  return response.data;
};