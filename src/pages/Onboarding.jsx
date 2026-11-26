
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { auth, db } from "../firebase/config";
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "firebase/firestore";
import "./Onboarding.css";

const ENGINEERING_SUBJECTS = [
  "Advanced Database Management Systems",
  "Advanced Java Programming",
  "Artificial Intelligence",
  "Basic Electrical Engineering",
  "Basic Electronics Engineering",
  "Big Data Analytics",
  "Calculus",
  "Cloud Computing",
  "Computer Architecture",
  "Computer Graphics",
  "Computer Networks",
  "Computer Organization",
  "Computer Programming",
  "Control Systems",
  "Data Analytics",
  "Data Communication",
  "Data Mining",
  "Data Structures",
  "Database Management Systems",
  "Design and Analysis of Algorithms",
  "Digital Electronics",
  "Digital Signal Processing",
  "Discrete Mathematics",
  "Electrical Machines",
  "Electromagnetic Theory",
  "Engineering Chemistry",
  "Engineering Drawing",
  "Engineering Mathematics",
  "Engineering Mechanics",
  "Engineering Physics",
  "Environmental Engineering",
  "Environmental Science",
  "Fluid Mechanics",
  "Human Values and Professional Ethics",
  "Machine Learning",
  "Microprocessors",
  "Mobile Application Development",
  "Network Security",
  "Object Oriented Programming",
  "Operating Systems",
  "Probability and Statistics",
  "Python Programming",
  "Software Engineering",
  "Software Testing",
  "Structural Engineering",
  "Theory of Computation",
  "Thermodynamics",
  "Web Development"
].sort((a, b) => a.localeCompare(b));

function Onboarding() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState({
    fullName: auth.currentUser?.displayName || "",
    college: "",
    course: "Computer Science and Engineering",
    year: "2nd Year",
    studyGoal: "3 hours",
    studyTime: "Evening",
    subjects: []
  });

  const [subjectSearch, setSubjectSearch] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setProfile({
      ...profile,
      [e.target.name]: e.target.value
    });
  };

  const filteredSubjects = ENGINEERING_SUBJECTS.filter(
    (subject) =>
      subject.toLowerCase().includes(subjectSearch.trim().toLowerCase()) &&
      !profile.subjects.includes(subject)
  );

  const handleSubjectSelect = (subject) => {
    setProfile((previous) => ({
      ...previous,
      subjects: [...previous.subjects, subject]
    }));

    setSubjectSearch("");
    setDropdownOpen(false);
  };

  const removeSubject = (subjectToRemove) => {
    setProfile((previous) => ({
      ...previous,
      subjects: previous.subjects.filter(
        (subject) => subject !== subjectToRemove
      )
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const user = auth.currentUser;

    if (!user) {
      navigate("/login");
      return;
    }

    if (profile.subjects.length === 0) {
      setError("Please select at least one subject.");
      return;
    }

    try {
      setLoading(true);

      const profileRef = doc(db, "users", user.uid);
      const existingProfile = await getDoc(profileRef);

      const profileData = {
        ...profile,
        subjects: profile.subjects.join(", "),
        email: user.email,
        updatedAt: serverTimestamp()
      };

      if (!existingProfile.exists()) {
        profileData.createdAt = serverTimestamp();
      }

      await setDoc(profileRef, profileData, { merge: true });

      const chatProfileRef = doc(db, "chatProfiles", user.uid);

      await setDoc(chatProfileRef, {
        displayName: profileData.fullName,
        updatedAt: serverTimestamp()
      }, { merge: true });

      navigate("/dashboard");

    } catch (err) {
      console.error("Profile saving error:", err);
      setError("Unable to save your profile. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="onboarding-container">
      <div className="onboarding-box">

        <h1>Study<span>Room.</span></h1>

        <h2>Welcome to StudyRoom!</h2>
        <p className="onboarding-subtitle">
          Let's personalize your learning experience.
        </p>

        <form onSubmit={handleSubmit}>

          <label>Full Name</label>
          <input
            type="text"
            name="fullName"
            placeholder="Enter your name"
            value={profile.fullName}
            onChange={handleChange}
            required
          />

          <label>College / University</label>
          <input
            type="text"
            name="college"
            placeholder="Enter your college name"
            value={profile.college}
            onChange={handleChange}
            required
          />

          <label>Course</label>
          <select name="course" value={profile.course} onChange={handleChange}>
            <option>Computer Science and Engineering</option>
            <option>Information Technology</option>
            <option>Artificial Intelligence and ML</option>
            <option>Electronics and Communication</option>
            <option>Electrical Engineering</option>
            <option>Mechanical Engineering</option>
            <option>Civil Engineering</option>
            <option>Chemical Engineering</option>
            <option>Other</option>
          </select>

          <label>Current Year</label>
          <select name="year" value={profile.year} onChange={handleChange}>
            <option>1st Year</option>
            <option>2nd Year</option>
            <option>3rd Year</option>
            <option>4th Year</option>
          </select>

          <label>Daily Study Goal</label>
          <select
            name="studyGoal"
            value={profile.studyGoal}
            onChange={handleChange}
          >
            <option>1 hour</option>
            <option>2 hours</option>
            <option>3 hours</option>
            <option>4 hours</option>
            <option>5+ hours</option>
          </select>

          <label>Preferred Study Time</label>
          <select
            name="studyTime"
            value={profile.studyTime}
            onChange={handleChange}
          >
            <option>Morning</option>
            <option>Afternoon</option>
            <option>Evening</option>
            <option>Night</option>
          </select>

          <label>Current Subjects</label>

          <div className="subject-selector">
            <input
              type="text"
              placeholder="Search subjects, e.g. Data..."
              value={subjectSearch}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                setSubjectSearch(e.target.value);
                setDropdownOpen(true);
              }}
              autoComplete="off"
            />

            {dropdownOpen && (
              <div className="subject-dropdown">
                {filteredSubjects.length > 0 ? (
                  filteredSubjects.map((subject) => (
                    <button
                      type="button"
                      key={subject}
                      className="subject-option"
                      onClick={() => handleSubjectSelect(subject)}
                    >
                      {subject}
                    </button>
                  ))
                ) : (
                  <p className="no-subjects">
                    No matching subjects found.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="selected-subjects">
            {profile.subjects.map((subject) => (
              <span className="subject-tag" key={subject}>
                {subject}
                <button
                  type="button"
                  onClick={() => removeSubject(subject)}
                  aria-label={`Remove ${subject}`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>

          <small className="subject-help">
            Search and select multiple subjects. You can remove any selection.
          </small>

          {error && (
            <p style={{ color: "#f87171" }}>{error}</p>
          )}

          <button
            type="submit"
            className="onboarding-btn"
            disabled={loading}
          >
            {loading ? "Saving Profile..." : "Save Profile & Continue"}
          </button>

        </form>
      </div>
    </div>
  );
}

export default Onboarding;
