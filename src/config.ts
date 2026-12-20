export const siteConfig = {
  name: "Eason Chen",
  title: "Embedded Systems / Firmware Engineer",
  description:
    "Personal portfolio of Yi-Hsuan (Eason) Chen — Embedded Systems, OS Kernels, and Firmware Engineering.",
  accentColor: "#1d4ed8",
  social: {
    email: "yschen1124@gmail.com",
    linkedin: "https://www.linkedin.com/in/easonchen11/",
    github: "https://github.com/EasonChen11",
  },
  aboutMe:
    "Graduate student in Network Engineering at NYCU focusing on embedded systems, operating system kernels, and real-time video pipelines. Experienced in building bare-metal RISC-V kernels, FreeRTOS-based IoT communication, and Python test automation.",
  skills: [
    "C",
    "C++",
    "Python",
    "RISC-V Assembly",
    "FreeRTOS",
    "ESP32",
    "Linux",
    "Docker",
    "Git",
  ],
  projects: [
    {
      name: "RISC-V OS Kernel (OrangePi RV2)",
      description:
        "Implemented a kernel from scratch on OrangePi RV2 hardware, covering boot flow, physical/virtual memory management, nested interrupt-driven timer and UART, thread scheduling, system calls, and VFS file access.",
      link: "",
      skills: ["C", "RISC-V Assembly", "OrangePi RV2"],
    },
    {
      name: "EV Charging Station Communication",
      description:
        "Integrated MicroOcpp on ESP32/FreeRTOS to implement OCPP 1.6 communication between a charging station (EVSE) and central system (CSMS) over WebSocket with an open-source SteVe server.",
      link: "",
      skills: ["ESP32", "FreeRTOS", "C++", "WebSocket"],
    },
    {
      name: "Real-Time Video Tracking Optimization",
      description:
        "Graduate research at NYCU Network Optimization Lab on optimizing a real-time ball-tracking pipeline using GStreamer, TrackNet, and Docker.",
      link: "",
      skills: ["GStreamer", "TrackNet", "Docker", "Python"],
    },
  ],
  experience: [
    {
      company: "MediaTek",
      title: "Firmware / Software Intern",
      dateRange: "Jun 2026 - Sep 2026",
      bullets: [
        "Built Python automation scripts to coordinate test equipment and devices for unattended Wi-Fi testing.",
        "Developed log parsing tools and standardized error-code mappings to streamline test result analysis.",
        "Followed spec-driven and test-driven workflows with iterative MVP demos.",
      ],
    },
    {
      company: "NYCU & CCU",
      title: "Teaching Assistant",
      dateRange: "Mar 2024 - Jan 2026",
      bullets: [
        "NYCU Sports Data Processing & Analysis: Designed Python labs for IMU data processing and visualization.",
        "CCU Introduction to Programming in C: Prepared course exercises, maintained DOMjudge automated grading, and assisted students with debugging.",
      ],
    },
  ],
  education: [
    {
      school: "National Yang Ming Chiao Tung University (NYCU)",
      degree: "M.S., Institute of Network Engineering",
      dateRange: "Sep 2025 - Present",
      achievements: [
        "Network Optimization Laboratory (NOL)",
        "Coursework: Operating Systems, Operating System Capstone, Memory & Storage Systems",
      ],
    },
    {
      school: "National Chung Cheng University (CCU)",
      degree: "B.S., Electrical Engineering",
      dateRange: "Sep 2021 - Jun 2025",
      achievements: [
        "NEAT Lab — Embedded Systems & AI",
        "Garmin Scholarship (2025) | CPE Professional Level",
      ],
    },
  ],
};
