import React, { useEffect, useState } from "react";
import {
    AlertCircle,
    CheckCircle,
    Gift,
    Video,
    Image as ImageIcon,
    Lightbulb,
    Package,
    Headphones,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { API_BASE_URL } from "../../config/api";
import "../../css/painter/PainterVoiceDashboard.css";

const PainterVoiceDashboard = () => {
    const navigate = useNavigate();

    const [loading, setLoading] = useState(true);

    const [stats, setStats] = useState({
        openSubmissions: null,
        resolved: null,
        rewardsEarned: null,
        myVideos: null,
    });

    useEffect(() => {
        fetchDashboardData();
    }, []);

    const fetchDashboardData = async () => {
        try {
            setLoading(true);

            const token = localStorage.getItem("token");

            const historyResponse = await fetch(
                `${API_BASE_URL}/api/painter/voice-history`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const historyData = await historyResponse.json();
            if (!historyResponse.ok || !historyData.success) {
                throw new Error(historyData.message || "Failed to load submission history");
            }
            const history = historyData.history || [];
            const openSubmissions = history.filter(
                (item) =>
                    [
                        "OPEN",
                        "ASSIGNED",
                        "UNDER_REVIEW",
                    ].includes(item.status)
            ).length;

            const resolved = history.filter(
                (item) =>
                    item.status === "RESOLVED" ||
                    item.status === "CLOSED"
            ).length;

            const myVideos = history.filter(
                (item) => item.type === "Video"
            ).length;

            setStats((previous) => ({
                ...previous,
                openSubmissions,
                resolved,
                myVideos,
            }));

            try {
                const rewardResponse = await fetch(
                    `${API_BASE_URL}/api/painter/reward-dashboard`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                const rewardData =
                    await rewardResponse.json();

                if (!rewardResponse.ok || !rewardData.success) {
                    throw new Error(rewardData.message || "Failed to load rewards");
                }
                setStats((previous) => ({
                    ...previous,
                    rewardsEarned: Number(rewardData.summary?.lifetimeRewards || 0),
                }));
            } catch (rewardError) {
                console.error(
                    "Reward dashboard error:",
                    rewardError
                );
                toast.error(rewardError.message || "Failed to load rewards");
            }
        } catch (error) {
            console.error(
                "Voice dashboard fetch error:",
                error
            );
            toast.error(error.message || "Failed to load submission history");
        } finally {
            setLoading(false);
        }
    };

    const handleAction = (type) => {
        switch (type) {
            case "VIDEO":
                navigate("/painter/voice-of-painter/upload-video");
                break;

            case "IMAGE":
                navigate("/painter/voice-of-painter/upload-images");
                break;

            case "PRODUCT":
                navigate("/painter/voice-of-painter/submit-feedback?type=PRODUCT_FEEDBACK");
                break;

            case "SUGGESTION":
                navigate("/painter/voice-of-painter/submit-feedback?type=SUGGESTION");
                break;

            case "COMPLAINT":
                navigate("/painter/voice-of-painter/submit-feedback?type=COMPLAINT");
                break;

            case "SERVICE":
                navigate("/painter/voice-of-painter/submit-feedback?type=SERVICE_FEEDBACK");
                break;

            default:
                break;
        }
    };

    return (
        <div className="painter-voice-dashboard-page">
            <div className="painter-voice-dashboard-header">
                <div>
                    <h1>Voice Dashboard</h1>

                    <p>
                        Painter App
                        <span>/</span>
                        Voice of Painter
                        <span>/</span>
                        Voice Dashboard
                    </p>
                </div>
            </div>

            <div className="painter-voice-dashboard-content">
                <p className="painter-voice-dashboard-subtitle">
                    Oneplus Spark PAINTS • Painter experience
                </p>

                <div className="painter-voice-stats-grid">
                    <div className="painter-voice-stat-card">
                        <div className="painter-voice-stat-icon orange">
                            <AlertCircle size={17} />
                        </div>

                        <div>
                            <span>Open Submissions</span>
                            <strong>
                                {loading
                                    ? "..."
                                    : stats.openSubmissions ?? "—"}
                            </strong>
                            <small>Awaiting review</small>
                        </div>
                    </div>

                    <div className="painter-voice-stat-card">
                        <div className="painter-voice-stat-icon green">
                            <CheckCircle size={17} />
                        </div>

                        <div>
                            <span>Resolved</span>
                            <strong>
                                {loading
                                    ? "..."
                                    : stats.resolved ?? "—"}
                            </strong>
                            <small>All time</small>
                        </div>
                    </div>

                    <div className="painter-voice-stat-card">
                        <div className="painter-voice-stat-icon purple">
                            <Gift size={17} />
                        </div>

                        <div>
                            <span>Rewards Earned</span>
                            <strong>
                                {loading
                                    ? "..."
                                    : stats.rewardsEarned?.toLocaleString(
                                        "en-IN"
                                    ) ?? "—"}
                            </strong>
                            <small>Lifetime rewards</small>
                        </div>
                    </div>

                    <div className="painter-voice-stat-card">
                        <div className="painter-voice-stat-icon blue">
                            <Video size={17} />
                        </div>

                        <div>
                            <span>My Videos</span>
                            <strong>
                                {loading
                                    ? "..."
                                    : stats.myVideos ?? "—"}
                            </strong>
                            <small>Uploaded</small>
                        </div>
                    </div>
                </div>

                <div className="painter-voice-experience-card">
                    <h2>Share your field experience</h2>

                    <div className="painter-voice-action-grid">
                        <button
                            type="button"
                            onClick={() =>
                                handleAction("VIDEO")
                            }
                        >
                            <Video size={15} />
                            <span>Upload Site Video</span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                handleAction("IMAGE")
                            }
                        >
                            <ImageIcon size={15} />
                            <span>Upload Images</span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                handleAction("PRODUCT")
                            }
                        >
                            <Package size={15} />
                            <span>Product Feedback</span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                handleAction("SUGGESTION")
                            }
                        >
                            <Lightbulb size={15} />
                            <span>Suggestion</span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                handleAction("COMPLAINT")
                            }
                        >
                            <AlertCircle size={15} />
                            <span>Complaint</span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                handleAction("SERVICE")
                            }
                        >
                            <Headphones size={15} />
                            <span>Service Feedback</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PainterVoiceDashboard;