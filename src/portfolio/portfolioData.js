/**
 * Comprehensive Data-Driven Portfolio Data Model for Kartik V Ambekar
 * Easily editable without modifying the 3D game engine.
 */

export const PORTFOLIO_DATA = {
  personal: {
    name: 'Kartik V Ambekar',
    shortName: 'Kartik',
    title: 'Data Engineer & AI/ML Developer',
    subtitle: 'Curious mind, creative coder, problem solver.',
    location: 'Bengaluru, Karnataka, India',
    email: 'kartik.v.ambekar@gmail.com',
    github: 'https://github.com/Kartik-Ambekar',
    linkedin: 'https://www.linkedin.com/in/kartik-v-ambekar/',
    x: 'https://x.com/kartik_ambekar',
    resumeUrl: '/assets/Kartik_V_Ambekar_CV.pdf',
    bio: `I am a Computer Science engineer with a strong focus on AI, machine learning, and full-stack application development. I enjoy building intelligent systems that combine deep learning, computer vision, and natural language processing to solve real-world problems. My work spans research, production-ready applications, and interactive user experiences, with a constant emphasis on clean architecture and scalability.`,
    highlights: [
      { label: 'Current Role', val: 'Data Engineer @ StoneX' },
      { label: 'Education', val: 'B.Tech CSE (9.48 CGPA)' },
      { label: 'Published Research', val: 'IEEE CSITSS 2024' },
      { label: 'Core Expertise', val: 'Data Eng, AI/ML, Cloud' }
    ]
  },

  locations: [
    {
      id: 'headquarters',
      name: 'PROFESSIONAL HEADQUARTERS',
      tagline: 'Professional Experience & Career History',
      icon: '🏢',
      accentColor: '#00f2fe',
      markerPosition: { x: 68, y: 0.1, z: -50 },
      landmarkPosition: { x: 82, y: 0, z: -50 },
      interactionRadius: 12.0,
      bannerText: 'Enterprise Experience • Data Platforms • Machine Learning',
      summary: 'Hands-on enterprise experience spanning financial data pipelines, machine learning systems, and full-stack web applications.',
      entries: [
        {
          company: 'StoneX Group Inc',
          role: 'Data Engineer',
          period: '2025 — Present',
          location: 'Bengaluru, India',
          badge: 'Current Role',
          badgeColor: '#00e676',
          overview: 'Engineering enterprise-grade data platforms and financial ETL/ELT pipelines supporting global trading operations.',
          bullets: [
            'Architect and optimize high-throughput data processing pipelines using Databricks and Azure Cloud infrastructure.',
            'Develop automated orchestration workflows using Apache Airflow to guarantee low-latency data availability.',
            'Implement full telemetry, pipeline monitoring, and alerts with Datadog and Splunk to ensure operational resilience.',
            'Design scalable relational and analytical data schemas for multi-asset transaction reporting.'
          ],
          technologies: ['Databricks', 'Azure Cloud', 'Apache Airflow', 'SQL', 'Python', 'Datadog', 'Splunk']
        },
        {
          company: 'Infobell IT Solutions Pvt Ltd',
          role: 'AI - ML Intern',
          period: '2024 — 2024',
          location: 'Bengaluru, India',
          badge: 'Internship',
          badgeColor: '#00b0ff',
          overview: 'Built machine learning prototypes, conversational AI analytics dashboards, and computer vision systems.',
          bullets: [
            'ConvoGene: Migrated conversational analytics backend from FastAPI to Flask, integrated Pinecone vector database for semantic search, and implemented LangSmith telemetry extraction.',
            'Sign Language Interpretation: Designed and deployed a real-time computer vision sign language translator with interactive Streamlit visualization.',
            'B4IGO Platform: Developed automated data ingestion forms with dynamic client-side validation and structured API submission.',
            'Conducted model training, data augmentation, and hyperparameter tuning for classification workflows.'
          ],
          technologies: ['Python', 'Flask', 'FastAPI', 'Pinecone Vector DB', 'LangSmith', 'OpenCV', 'Streamlit', 'TensorFlow']
        },
        {
          company: 'Doozie Software Solutions',
          role: 'Software Development Intern',
          period: '2023 — 2023',
          location: 'Bengaluru, India',
          badge: 'Internship',
          badgeColor: '#ab47bc',
          overview: 'Developed intuitive, responsive user interfaces and front-end architectures for cloud web platforms.',
          bullets: [
            'Engineered dynamic, accessible web interfaces utilizing React.js, modern CSS, and component-based UI design.',
            'Designed a full-featured livestock management platform featuring animal health telemetry, tracking, and adoption workflows.',
            'Integrated RESTful APIs, optimized state management, and streamlined user onboarding flows.'
          ],
          technologies: ['React.js', 'JavaScript (ES6+)', 'HTML5', 'CSS3', 'REST APIs', 'UI/UX Design']
        }
      ]
    },

    {
      id: 'ai_district',
      name: 'AI INNOVATION DISTRICT',
      tagline: 'Flagship Projects & Intelligent Systems',
      icon: '🚀',
      accentColor: '#e056fd',
      markerPosition: { x: 0, y: 0.1, z: -52 },
      landmarkPosition: { x: 0, y: 0, z: -70 },
      interactionRadius: 13.0,
      bannerText: 'DermaDetect • ConvoGene • Sign Language AI • 3D City Engine',
      summary: 'A showcase of deep learning models, generative AI architectures, computer vision pipelines, and full-stack applications.',
      projects: [
        {
          id: 'dermadetect',
          title: 'DermaDetect — Melanoma Skin Cancer Classification',
          category: 'Deep Learning & Healthcare Vision',
          featured: true,
          metrics: '96% Accuracy | 9,000+ ISIC Images | IEEE Published',
          description: 'A deep learning melanoma skin cancer classification system built using Convolutional Neural Networks (CNNs). Trained on over 9,000 dermoscopic lesion images from the ISIC dataset, the model incorporates data augmentation, batch normalization, and dropout to achieve 96% classification accuracy in distinguishing benign from malignant lesions.',
          highlights: [
            'Published in IEEE CSITSS 2024 (indexed on IEEE Xplore).',
            'Robust performance across varied skin pigmentation and lesion morphologies.',
            'Designed as a scalable clinical decision-support tool for early non-invasive screening.'
          ],
          technologies: ['Python', 'PyTorch', 'TensorFlow', 'OpenCV', 'Scikit-Learn', 'ISIC Dataset'],
          links: [
            { label: 'IEEE Paper', url: 'https://ieeexplore.ieee.org/abstract/document/10816939', type: 'paper' },
            { label: 'GitHub Repo', url: 'https://github.com/Kartik-Ambekar', type: 'github' }
          ]
        },
        {
          id: 'convogene',
          title: 'ConvoGene — Conversational AI & Analytics Platform',
          category: 'Generative AI & Semantic Retrieval',
          featured: true,
          metrics: 'Pinecone Vector DB | LangSmith Telemetry | Flask Backend',
          description: 'An intelligent conversational analytics platform combining large language models with vector embeddings for high-precision domain-specific information retrieval. Integrated Pinecone for semantic vector search, refactored backend microservices from FastAPI to Flask, and implemented LangSmith telemetry for end-to-end LLM observability.',
          highlights: [
            'Vector search using high-dimensional dense embeddings for context-aware Q&A.',
            'Full tracing of tokens, latency, cost, and tool calls with LangSmith.',
            'Production microservice architecture with low-latency streaming endpoints.'
          ],
          technologies: ['Python', 'Flask', 'Pinecone', 'LangSmith', 'OpenAI API', 'Docker'],
          links: [
            { label: 'GitHub', url: 'https://github.com/Kartik-Ambekar', type: 'github' }
          ]
        },
        {
          id: 'sign_language',
          title: 'Real-Time Computer Vision Sign Language Interpreter',
          category: 'Computer Vision & Human-Computer Interaction',
          featured: false,
          metrics: 'Real-Time Inference | 21 Hand Landmarks | Interactive Streamlit App',
          description: 'A real-time sign language gesture recognition system leveraging OpenCV and MediaPipe to detect hand landmarks and classify gestures into text and speech. Designed with a Streamlit interface to enable accessibility for speech and hearing-impaired communities.',
          highlights: [
            'Extracts 21 3D hand landmarks in real time with high spatial fidelity.',
            'Instant translation to readable textual feedback with low computational footprint.',
            'Browser-based live webcam stream processing.'
          ],
          technologies: ['Python', 'OpenCV', 'MediaPipe', 'Streamlit', 'NumPy'],
          links: [
            { label: 'GitHub', url: 'https://github.com/Kartik-Ambekar', type: 'github' }
          ]
        },
        {
          id: 'city_engine',
          title: 'Interactive 3D Coastal Metropolis & Portfolio Engine',
          category: 'Creative Engineering & Graphics',
          featured: true,
          metrics: 'Three.js | PBR Materials | 60 FPS Browser Graphics',
          description: 'A photorealistic open-world 3D digital portfolio built entirely in the browser using Three.js and WebGL. Features dynamic time-of-day lighting, PBR materials, living ambient traffic and pedestrian navigation, contact shadows, and spatial architectural storytelling.',
          highlights: [
            'Zero external 3D model bloat — built with performant procedural geometry and PBR canvas textures.',
            'Living city simulation with lane-following traffic and autonomous pedestrians.',
            'Interactive architectural hubs representing professional milestones.'
          ],
          technologies: ['JavaScript', 'Three.js', 'WebGL', 'Vite', 'HTML5 Canvas', 'CSS3 Glassmorphism'],
          links: [
            { label: 'GitHub', url: 'https://github.com/Kartik-Ambekar', type: 'github' }
          ]
        },
        {
          id: 'b4igo',
          title: 'B4IGO — Automated Data Ingestion & Validation Portal',
          category: 'Web Applications & Data Systems',
          featured: false,
          metrics: 'Dynamic Schema Validation | Secure API Pipeline',
          description: 'A client-facing enterprise portal designed for high-integrity data entry, automated schema verification, and secure API transport. Reduces human data-entry errors through instant visual feedback.',
          highlights: [
            'Dynamic schema-driven form generation with real-time regex & type validation.',
            'Clean asynchronous REST architecture with error boundary recovery.'
          ],
          technologies: ['React.js', 'JavaScript', 'CSS3', 'REST APIs', 'Node.js'],
          links: [
            { label: 'GitHub', url: 'https://github.com/Kartik-Ambekar', type: 'github' }
          ]
        },
        {
          id: 'livestock_mgmt',
          title: 'Livestock Telemetry & Management Platform',
          category: 'Full-Stack Systems & Telemetry',
          featured: false,
          metrics: 'Animal Telemetry | Health Records | Adoption Workflows',
          description: 'Comprehensive animal health monitoring and adoption platform developed during internship at Doozie Software. Manages vital statistics, medical logs, and care tracking workflows.',
          highlights: [
            'Interactive dashboards for livestock vital telemetry tracking.',
            'Streamlined adoption management workflows and multi-role access controls.'
          ],
          technologies: ['React.js', 'Redux', 'Bootstrap', 'REST APIs'],
          links: [
            { label: 'GitHub', url: 'https://github.com/Kartik-Ambekar', type: 'github' }
          ]
        }
      ]
    },

    {
      id: 'research_institute',
      name: 'RESEARCH INSTITUTE',
      tagline: 'Academic Excellence & DermaDetect Research',
      icon: '🎓',
      accentColor: '#f39c12',
      markerPosition: { x: -80, y: 0.1, z: -52 },
      landmarkPosition: { x: -80, y: 0, z: -70 },
      interactionRadius: 13.0,
      bannerText: 'M.S. Ramaiah University (9.48 GPA) • IEEE Publication',
      summary: 'Academic foundation, peer-reviewed scientific publications, university honors, and professional technical certifications.',
      education: {
        institution: 'M.S. Ramaiah University of Applied Sciences',
        degree: 'Bachelor of Technology (B.Tech) in Computer Science & Engineering',
        period: '2021 — 2025',
        location: 'Bengaluru, Karnataka, India',
        gpa: '9.48 / 10.0',
        distinction: 'First Class with Distinction',
        url: 'https://www.msruas.ac.in/',
        coursework: [
          'Artificial Intelligence',
          'Computer Vision',
          'Analysis & Design of Algorithms',
          'Data Structures & Algorithms',
          'Operating Systems',
          'Computer Networks',
          'Information Security',
          'Web Application Development'
        ]
      },
      publications: [
        {
          title: 'DermaDetect — Advanced Melanoma Skin Cancer Classification Using Convolutional Neural Networks',
          authors: 'Kartik V Ambekar, Dr. Padma Priya Dharishini',
          conference: '8th IEEE International Conference on Computation System and Information Technology for Sustainable Solutions (CSITSS-2024)',
          publisher: 'IEEE Xplore',
          date: 'November 2024',
          doi: '10.1109/CSITSS63842.2024.10816939',
          url: 'https://ieeexplore.ieee.org/abstract/document/10816939',
          abstract: 'Melanoma is the most aggressive and lethal form of skin cancer, yet early diagnosis dramatically increases patient survival rates above 95%. This paper presents DermaDetect, an automated deep learning classification pipeline based on Convolutional Neural Networks (CNNs). Trained and evaluated on over 9,000 dermoscopic lesion images from the International Skin Imaging Collaboration (ISIC), the model leverages customized convolutional layers, batch normalization, and targeted data augmentation. DermaDetect achieves an outstanding 96% diagnostic classification accuracy, providing clinicians with a dependable, non-invasive decision-support diagnostic tool.',
          keywords: ['Deep Learning', 'Convolutional Neural Networks (CNN)', 'Melanoma Detection', 'ISIC Dataset', 'Medical Image Classification', 'Computer Vision']
        }
      ],
      certifications: [
        { name: 'Machine Learning A-Z: AI, Python & Deep Learning', issuer: 'Udemy', date: '2024' },
        { name: 'Blockchain Specialization & Smart Contracts', issuer: 'Udemy', date: '2024' }
      ]
    },

    {
      id: 'tech_center',
      name: 'TECHNOLOGY CENTER',
      tagline: 'Technical Skills & Architecture Matrix',
      icon: '⚡',
      accentColor: '#00e676',
      markerPosition: { x: 0, y: 0.1, z: 42 },
      landmarkPosition: { x: 0, y: 0, z: 60 },
      interactionRadius: 13.0,
      bannerText: 'Data Eng • AI/ML • Programming • Backend • Cloud & Tools',
      summary: 'Proficiency matrix categorized into Data Engineering, Artificial Intelligence, Core Programming, Backend Development, and DevOps.',
      categories: [
        {
          name: 'Data Engineering',
          icon: '🗄️',
          color: '#00f2fe',
          description: 'Building robust, high-volume data platforms, streaming pipelines, and analytical schemas.',
          skills: [
            { name: 'Databricks', level: 92, tag: 'Lakehouse / Spark' },
            { name: 'Azure Cloud', level: 88, tag: 'Data Services' },
            { name: 'Apache Airflow', level: 86, tag: 'Orchestration' },
            { name: 'ETL / ELT Pipelines', level: 90, tag: 'High-Throughput' },
            { name: 'Pinecone Vector DB', level: 88, tag: 'Vector Search' },
            { name: 'MySQL / Relational SQL', level: 90, tag: 'Schema & Queries' }
          ]
        },
        {
          name: 'AI & Machine Learning',
          icon: '🧠',
          color: '#e056fd',
          description: 'Deep neural networks, computer vision, natural language processing, and medical diagnostics.',
          skills: [
            { name: 'Convolutional Neural Networks (CNN)', level: 94, tag: 'Computer Vision' },
            { name: 'PyTorch / TensorFlow', level: 88, tag: 'Model Training' },
            { name: 'OpenCV / MediaPipe', level: 90, tag: 'Image & Video' },
            { name: 'LangSmith', level: 85, tag: 'LLM Observability' },
            { name: 'Data Augmentation', level: 92, tag: 'Generalization' },
            { name: 'Medical Image Classification', level: 94, tag: 'ISIC / Healthcare' }
          ]
        },
        {
          name: 'Programming Languages',
          icon: '💻',
          color: '#fbc02d',
          description: 'Versatile engineering across systems-level languages, scripting, and web technologies.',
          skills: [
            { name: 'Python', level: 95, tag: 'Core / Scripting / AI' },
            { name: 'C', level: 85, tag: 'Data Structures / Memory' },
            { name: 'JavaScript (ES6+)', level: 90, tag: 'Modern Web / Async' },
            { name: 'SQL', level: 92, tag: 'Complex Queries / Joins' },
            { name: 'HTML5 & Modern CSS3', level: 90, tag: 'Responsive Layouts' }
          ]
        },
        {
          name: 'Backend & Web Systems',
          icon: '⚙️',
          color: '#ff7675',
          description: 'Designing resilient microservices, high-performance APIs, and interactive frontend interfaces.',
          skills: [
            { name: 'Flask', level: 92, tag: 'RESTful Microservices' },
            { name: 'FastAPI', level: 88, tag: 'High-Performance APIs' },
            { name: 'React.js', level: 88, tag: 'Frontend Components' },
            { name: 'Streamlit', level: 94, tag: 'Rapid AI Prototypes' },
            { name: 'REST API Design', level: 90, tag: 'Clean Architecture' }
          ]
        },
        {
          name: 'Tools & Observability',
          icon: '🛠️',
          color: '#a29bfe',
          description: 'Enterprise telemetry, containerization, graphics programming, and modern developer tooling.',
          skills: [
            { name: 'Datadog', level: 85, tag: 'Metrics & APM' },
            { name: 'Splunk', level: 84, tag: 'Log Analysis' },
            { name: 'Git & GitHub', level: 94, tag: 'Version Control' },
            { name: 'Docker', level: 82, tag: 'Containerization' },
            { name: 'Three.js / WebGL', level: 88, tag: '3D Graphics' },
            { name: 'Vite / Modern Tooling', level: 90, tag: 'Fast Bundling' }
          ]
        }
      ]
    },

    {
      id: 'blogs_pavilion',
      name: 'BLOGS & PUBLICATIONS PAVILION',
      tagline: 'Technical Writing, Research Insights & Engineering Articles',
      icon: '📝',
      accentColor: '#f0932b',
      markerPosition: { x: 148, y: 0.1, z: 25 },
      landmarkPosition: { x: 160, y: 0, z: 25 },
      interactionRadius: 12.0,
      bannerText: 'DermaDetect Research • Data Engineering • RAG Architecture • 3D Web Graphics',
      summary: 'A curated collection of technical writings, architectural deep dives, and scientific research insights authored by Kartik V Ambekar.',
      articles: [
        {
          id: 'dermadetect-blog',
          title: 'DermaDetect – Detecting Melanoma Using Deep Learning',
          date: 'November 07, 2024',
          readTime: '4 min read',
          category: 'Research & Healthcare AI',
          featured: true,
          tags: ['Deep Learning', 'CNN', 'Healthcare', 'Computer Vision', 'ISIC Dataset'],
          description: 'An in-depth breakdown of our IEEE research: how convolutional neural networks can assist clinicians by automatically classifying skin lesions with 96% accuracy.',
          keyTakeaways: [
            'Melanoma accounts for ~4% of skin cancer cases but causes ~75% of skin cancer mortality. Early detection raises survival above 95%.',
            'CNN architecture extracts spatial patterns including asymmetry, border irregularity, and multi-scale color variations without handcrafted rules.',
            'Trained on 9,000+ dermoscopic images using data augmentation, batch normalization, and dropout to eliminate overfitting.',
            'Acts as an AI clinical decision-support tool to reduce specialist workload and improve early screening in remote healthcare.'
          ],
          url: 'https://kartik-ambekar.github.io/blog/2024/dermadetect/',
          fullArticle: {
            subtitle: 'Automated Skin Cancer Classification Using Deep Convolutional Neural Networks',
            publishedIn: '8th IEEE International Conference on Computation System and Information Technology for Sustainable Solutions (CSITSS-2024)',
            abstract: 'Melanoma is the most lethal form of skin cancer, yet early clinical diagnosis yields a survival rate exceeding 95%. This article examines how we designed, trained, and validated DermaDetect—a deep learning framework utilizing convolutional neural networks (CNNs) to achieve 96.0% classification accuracy on the benchmark ISIC skin lesion dataset.',
            sections: [
              {
                heading: '1. Clinical Motivation & Diagnostic Challenges',
                paragraphs: [
                  'Skin cancer is among the most widespread malignancies globally. While malignant melanoma accounts for approximately 4% of total skin cancer diagnoses, it is responsible for upwards of 75% of skin cancer deaths. The clinical prognosis is overwhelmingly dictated by early detection: stage I melanoma presents a 5-year survival rate near 99%, but late-stage metastatic melanoma plunges that figure below 30%.',
                  'Traditional clinical evaluation follows the dermatological ABCD criteria (Asymmetry, Border irregularity, Color variegation, and Diameter > 6mm). However, manual visual inspection is inherently subjective, heavily dependent on practitioner experience, and prone to diagnostic discrepancy in rural or under-resourced healthcare facilities.'
                ],
                callout: 'The primary challenge is subtle morphological similarity: early malignant melanoma often mimics benign dysplastic nevi, requiring deep spatial feature learning rather than hand-crafted heuristic rules.'
              },
              {
                heading: '2. Dataset Preparation & Combating Class Imbalance',
                paragraphs: [
                  'Our research utilized the International Skin Imaging Collaboration (ISIC) dermoscopic archive, curated from multiple global clinical repositories totaling over 9,000 high-resolution dermatological images.',
                  'To address severe class imbalance between benign melanocytic nevi and rare malignant melanomas, we instituted a multi-stage data augmentation pipeline. Images underwent standardized bicubic downsampling to 224x224, followed by dynamic transformations:'
                ],
                bulletPoints: [
                  'Random affine transformations: horizontal/vertical flips, affine rotations (-30° to +30°), and shear distortion.',
                  'Photometric jitter: adjustments in brightness, contrast, and saturation to replicate diverse clinical lighting.',
                  'Rigorous patient-level splitting (80% train, 10% validation, 10% test) ensuring zero data leakage across splits.'
                ]
              },
              {
                heading: '3. Neural Network Architecture & Regularization',
                paragraphs: [
                  'DermaDetect evaluates multiple deep convolutional backbones (ResNet-50 and MobileNetV2) with customized classification heads. Initial convolutional blocks capture localized edge frequencies, hair artifact suppressions, and pigment networks.',
                  'Deeper convolutional blocks learn high-level semantic representations of lesion symmetry, boundary fractal dimension, and multi-scale color pigmentation without requiring manual segmentation masks.'
                ],
                bulletPoints: [
                  'Batch Normalization layers after each convolutional stage to stabilize internal covariate shift.',
                  'Spatial Dropout (rate = 0.45) prior to final dense layers to prevent co-adaptation of weights.',
                  'AdamW optimizer paired with Cosine Annealing learning rate scheduling (initial lr = 1e-4).'
                ]
              },
              {
                heading: '4. Quantitative Evaluation & Clinical Decision Support',
                paragraphs: [
                  'On the held-out test split, the model demonstrated 96.0% overall classification accuracy, achieving a sensitivity of 0.94 and specificity of 0.97. Receiver Operating Characteristic (ROC) analysis yielded an Area Under the Curve (AUC) of 0.982.',
                  'Crucially, DermaDetect is structured as an AI clinical decision-support tool. It outputs calibrated class probability confidence intervals alongside Grad-CAM saliency heatmaps, allowing clinicians to visually inspect which morphological regions influenced the model\'s diagnosis.'
                ]
              }
            ],
            conclusion: 'By democratizing dermatological screening through automated deep learning classification, DermaDetect provides a vital second opinion for primary care physicians, substantially accelerating time-to-treatment when every week counts.',
            citation: 'Ambekar, K. V., et al., "DermaDetect: Detecting Melanoma using Deep Learning," IEEE CSITSS 2024, IEEE Xplore.'
          }
        },
        {
          id: 'data-pipelines-blog',
          title: 'Architecting Enterprise Streaming Pipelines with Databricks & Apache Airflow',
          date: 'January 15, 2025',
          readTime: '6 min read',
          category: 'Data Engineering',
          featured: true,
          tags: ['Databricks', 'Apache Spark', 'Airflow', 'Azure Cloud', 'ETL/ELT'],
          description: 'Engineering high-throughput, low-latency financial transaction pipelines with automated DAG orchestration and real-time observability.',
          keyTakeaways: [
            'Structured Streaming patterns with Delta Lake for ACID-compliant, replayable data ingestion at enterprise scale.',
            'Airflow DAG orchestration strategies with dynamic sensor retries, task isolation, and alert routing.',
            'Full pipeline observability utilizing Datadog metrics and Splunk log correlation to catch latency spikes early.'
          ],
          url: 'https://kartik-ambekar.github.io/blog/',
          fullArticle: {
            subtitle: 'Building Enterprise Lakehouse Streaming Pipelines with ACID Guarantees',
            publishedIn: 'Engineering Architecture Whitepaper',
            abstract: 'Modern enterprise organizations process millions of events daily that mandate sub-minute processing latencies while preserving strict financial compliance and transactional integrity. This deep dive details how to design scalable, fault-tolerant streaming pipelines leveraging Databricks Structured Streaming, Delta Lake, and Apache Airflow.',
            sections: [
              {
                heading: '1. The Evolution of Lakehouse Architecture',
                paragraphs: [
                  'For decades, enterprise data engineering wrestled with the dual-system dilemma: maintaining an unstructured object store (data lake) for bulk storage and a proprietary relational engine (data warehouse) for BI queries. This bifurcated pattern created redundant ETL pipelines, stale data synchronizations, and brittle consistency guarantees.',
                  'The Lakehouse architecture unifies both worlds. Built atop open table formats like Delta Lake with Parquet storage, it provides ACID transaction semantics, schema enforcement, time-travel auditing, and concurrent reader/writer isolation.'
                ],
                callout: 'ACID guarantees turn object storage into an enterprise-grade transactional datastore capable of handling high-volume continuous micro-batches without read anomalies.'
              },
              {
                heading: '2. The Medallion Paradigm: Bronze, Silver & Gold',
                paragraphs: [
                  'Our data platform processes incoming telemetry, audit trails, and financial transactions across a multi-tier Medallion architecture:'
                ],
                bulletPoints: [
                  'Bronze Layer (Raw Ingestion): Append-only landing zone storing raw payloads with origin timestamps and ingestion metadata. Preserves raw fidelity for complete replayability.',
                  'Silver Layer (Enriched & Cleaned): Schema-validated, deduplicated, and conformed data. Joins streaming records with slowly changing dimensions (SCD Type 2).',
                  'Gold Layer (Aggregated Marts): Business-level aggregations and dimensional models optimized for real-time dashboards and analytics.'
                ]
              },
              {
                heading: '3. Streaming Mechanics, Watermarking & State Management',
                paragraphs: [
                  'Real-world networks introduce out-of-order event arrivals and network delays. Utilizing Spark Structured Streaming watermarks, the engine tracks event-time progress and evicts historical state store memory safely.',
                  'Checkpoint directories stored on distributed object storage ensure exactly-once processing semantics: if a cluster node fails mid-batch, the pipeline resumes from the last committed micro-batch offset without data loss or duplication.'
                ]
              },
              {
                heading: '4. Workflow Orchestration & Mission-Critical Observability',
                paragraphs: [
                  'While Structured Streaming handles real-time ingestion, Apache Airflow serves as the master workflow orchestrator. Dynamic DAGs coordinate daily data quality reconciliations, partition compactions, and downstream machine learning pipelines.',
                  'Observability is anchored by Datadog metrics and Splunk log aggregation. Custom emitters push micro-batch durations, processed rows per second, and backlog lag to real-time dashboards with automated PagerDuty escalation.'
                ]
              }
            ],
            conclusion: 'Combining Delta Lake transactional storage with automated DAG orchestration produces an elastic data platform that easily scales to gigabytes per second while delivering verifiable data governance and sub-second query performance.'
          }
        },
        {
          id: 'rag-architecture-blog',
          title: 'Multi-Modal Retrieval-Augmented Generation (RAG) Architecture',
          date: 'September 20, 2024',
          readTime: '5 min read',
          category: 'Generative AI',
          featured: false,
          tags: ['RAG', 'LangChain', 'Pinecone', 'Vector Embeddings', 'LLM'],
          description: 'Techniques for hybrid vector retrieval, contextual chunking, and multi-turn context management in domain-specific AI assistants like ConvoGene.',
          keyTakeaways: [
            'Dense vector embeddings with Pinecone for sub-50ms semantic search over complex enterprise knowledge bases.',
            'Prompt structuring and context distillation to mitigate hallucinations and ensure deterministic citations.',
            'LangSmith telemetry tracing to monitor token burn, evaluation metrics, and LLM call latency.'
          ],
          url: 'https://kartik-ambekar.github.io/blog/',
          fullArticle: {
            subtitle: 'Hybrid Vector Search, Dynamic Chunking & Hallucination Mitigation in Enterprise AI',
            publishedIn: 'Generative AI Systems Review',
            abstract: 'While Large Language Models possess broad generalized reasoning capabilities, enterprise deployment demands deterministic citations, strict domain grounding, and up-to-the-minute organizational knowledge. This article explores production architecture for multi-modal Retrieval-Augmented Generation (RAG) with sub-50ms query latencies.',
            sections: [
              {
                heading: '1. The Enterprise LLM Grounding Challenge',
                paragraphs: [
                  'Direct prompting of off-the-shelf LLMs frequently leads to hallucinations—confident assertions unsupported by ground-truth facts. Furthermore, model parametric knowledge suffers from fixed training cutoffs and cannot natively query internal proprietary databases or enterprise documents.',
                  'Retrieval-Augmented Generation (RAG) bifurcates the challenge: information retrieval identifies authoritative source passages, and the LLM acts purely as an analytical synthesis engine operating over the retrieved context.'
                ],
                callout: 'By constraining the model to generate responses strictly from verified contextual documents, hallucination rates drop by over 80% while providing transparent source citations.'
              },
              {
                heading: '2. Contextual Chunking & Hybrid Retrieval Mechanics',
                paragraphs: [
                  'Naïve fixed-token chunking often fractures logical thoughts across paragraph boundaries. In ConvoGene, we implemented semantic boundary chunking, preserving document hierarchies, tables, and section headings.',
                  'For retrieval, single-mode dense embeddings often struggle with exact keyword queries (like error codes or SKU IDs). We utilize hybrid retrieval:'
                ],
                bulletPoints: [
                  'Dense Vector Search (Pinecone): Cosine similarity over 1536-dimensional embeddings capturing conceptual nuances.',
                  'Sparse Keyword Search (BM25): Frequency-based token matching capturing exact keywords, acronyms, and identifiers.',
                  'Reciprocal Rank Fusion (RRF): Blends rankings from both retrieval systems into a normalized candidate list.',
                  'Cross-Encoder Re-Ranking: A compact transformer scores candidate passages against the query, discarding irrelevant noise.'
                ]
              },
              {
                heading: '3. Context Distillation & Hallucination Guardrails',
                paragraphs: [
                  'Feeding excessive passages to an LLM induces the "lost in the middle" phenomenon where attention drifts. Dynamic context distillation extracts only relevant sentence spans, condensing prompt overhead.',
                  'System prompts enforce strict citation boundaries: every substantive factual claim must cite a verified source identifier. If context is insufficient, the system gracefully clarifies rather than inventing conjectures.'
                ]
              },
              {
                heading: '4. Production Observability with LangSmith',
                paragraphs: [
                  'Every prompt invocation, retrieved chunk score, token consumption count, and latency profile is logged to LangSmith. Automated synthetic eval pipelines periodically test prompt variations against a gold-standard benchmark to catch regressions before deployment.'
                ]
              }
            ],
            conclusion: 'Production-ready RAG is not simply calling an embedding API; it is an integrated engineering pipeline combining hybrid search, strict semantic distillation, and deep observability to create trustworthy enterprise AI systems.'
          }
        },
        {
          id: 'threejs-openworld-blog',
          title: 'Spatial Computing & 3D Web Graphics with Three.js & Modern WebGL',
          date: 'February 10, 2025',
          readTime: '7 min read',
          category: 'Creative Engineering',
          featured: false,
          tags: ['Three.js', 'WebGL', 'Shaders', 'Interactive 3D', 'Performance'],
          description: 'Rendering photorealistic open-world environments in the browser using PBR materials, GTAO contact shadows, and 60 FPS performance optimizations.',
          keyTakeaways: [
            'Procedural canvas texture generation eliminates multi-megabyte image downloads for instant initial load times.',
            'Geometry batching and instanced rendering to maintain smooth 60 FPS with complex urban architecture.',
            'Post-processing pipelines balancing Ground Truth Ambient Occlusion, tone mapping, and bloom.'
          ],
          url: 'https://kartik-ambekar.github.io/blog/',
          fullArticle: {
            subtitle: 'Engineering 60 FPS Living Open-World 3D Experiences with WebGL & Three.js',
            publishedIn: 'WebGL & Interactive Graphics Architecture',
            abstract: 'Building an interactive 3D metropolis inside a browser requires balancing visual realism with tight compute and memory budgets. This technical breakdown explores how this open-world portfolio renders dynamic traffic, animated pedestrians, procedural architecture, and spatial audio at a stable 60 FPS.',
            sections: [
              {
                heading: '1. Beyond Static Web Portfolios',
                paragraphs: [
                  'Traditional digital portfolios are flat, scrollable documents. By mapping professional milestones into an interactive 3D cityscape—where technical skills form skyscrapers, projects inhabit research districts, and career history anchors plazas—the portfolio becomes a memorable spatial journey.',
                  'However, running open-world physics, pedestrian navigation, vehicle traffic, and modern PBR lighting in a single browser thread demands aggressive optimization.'
                ],
                callout: 'Every byte, draw call, and garbage collection cycle counts when building high-performance browser-based graphics experiences.'
              },
              {
                heading: '2. Draw Call Optimization & Instanced Rendering',
                paragraphs: [
                  'In WebGL, sending thousands of distinct draw calls per frame stalls the CPU-GPU communication pipeline. To achieve 60 FPS, we implemented comprehensive instanced rendering:'
                ],
                bulletPoints: [
                  'InstancedMesh for Urban Elements: Thousands of street trees, foliage bushes, modern lampposts, and fire hydrants are rendered in just 4 combined draw calls.',
                  'Procedural Canvas Texturing: Instead of downloading multi-megabyte PNG textures over the wire, building facades, street names, and billboard displays are generated dynamically in-memory via HTML5 Canvas.',
                  'Frustum & Distance Culling: Objects outside the camera field of view or beyond sector horizons are culled before rendering.'
                ]
              },
              {
                heading: '3. Decoupled Physics & Smooth Vehicle Kinematics',
                paragraphs: [
                  'Rendering and physics run on independent tick schedules. The physics world utilizes an analytical raycasting model for vehicle wheels, simulating suspension dampening, lateral tire friction, and centripetal steering without unstable rigid-body mesh collisions.',
                  'Pedestrian navigation employs waypoint networks with flocking collision avoidance, ensuring natural crowd movement across sidewalks without intersecting building colliders.'
                ]
              },
              {
                heading: '4. Post-Processing & Lighting Pipelines',
                paragraphs: [
                  'Visual fidelity is elevated through a custom post-processing pipeline featuring UnrealBloomPass for neon signage, ACESFilmic tone mapping for photographic dynamic range, and soft directional shadows aligned with the time-of-day solar cycle.'
                ]
              }
            ],
            conclusion: 'Modern WebGL proves that high-performance, immersive spatial experiences can be delivered directly in the browser with zero install friction, turning code and engineering projects into living, interactive worlds.'
          }
        }
      ]
    },

    {
      id: 'skyline_viewpoint',
      name: 'SKYLINE VIEWPOINT',
      tagline: 'Personal Introduction & Executive Summary',
      icon: '🌅',
      accentColor: '#ff7675',
      markerPosition: { x: 165, y: 0.1, z: -45 },
      landmarkPosition: { x: 175, y: 0, z: -45 },
      interactionRadius: 11.0,
      bannerText: 'Kartik V Ambekar • Bio, Philosophy & Resume',
      summary: 'Meet Kartik V Ambekar — passionate data engineer, published AI researcher, and creative technologist.',
      profile: {
        headline: 'Bridging Data Engineering, Machine Learning, and Interactive Experiences',
        bio: `I am a Computer Science engineer based in Bengaluru, India, with a strong focus on AI, machine learning, and full-stack application development. I enjoy building intelligent systems that combine deep learning, computer vision, and natural language processing to solve real-world problems.
My experience spans designing enterprise data platforms, authoring IEEE-published deep learning research on melanoma detection (DermaDetect), and engineering full-stack AI dashboards.
Driven by curiosity, clean architecture, and continuous learning, I build software that is both technically robust and delightfully accessible.`,
        strengths: [
          { title: 'End-to-End Execution', desc: 'From training deep neural models to scaling enterprise data pipelines and deploying polished user interfaces.' },
          { title: 'Analytical Rigor', desc: '9.48 university CGPA and peer-reviewed research publication in computer vision and healthcare diagnostics.' },
          { title: 'Creative Innovation', desc: 'Designing unique experiences like this fully interactive 3D WebGL open-world portfolio engine.' }
        ],
        resume: {
          filename: 'Kartik_V_Ambekar_CV.pdf',
          url: '/assets/Kartik_V_Ambekar_CV.pdf',
          size: '57 KB'
        }
      }
    },

    {
      id: 'contact_center',
      name: 'CONTACT CENTER',
      tagline: 'Direct Communication & Social Channels',
      icon: '✉️',
      accentColor: '#00c6ff',
      markerPosition: { x: 145, y: 0.1, z: -115 },
      landmarkPosition: { x: 155, y: 0, z: -115 },
      interactionRadius: 11.0,
      bannerText: 'Email • GitHub • LinkedIn • Bengaluru, India',
      summary: 'Have an interesting opportunity, research collaboration, or project? Connect directly with Kartik.',
      channels: [
        {
          name: 'Direct Email',
          value: 'kartik.v.ambekar@gmail.com',
          href: 'mailto:kartik.v.ambekar@gmail.com',
          icon: '✉️',
          actionText: 'Send Email',
          copyable: true
        },
        {
          name: 'LinkedIn Profile',
          value: 'linkedin.com/in/kartik-v-ambekar',
          href: 'https://www.linkedin.com/in/kartik-v-ambekar/',
          icon: '💼',
          actionText: 'Connect on LinkedIn',
          copyable: false
        },
        {
          name: 'GitHub Repositories',
          value: 'github.com/Kartik-Ambekar',
          href: 'https://github.com/Kartik-Ambekar',
          icon: '🐙',
          actionText: 'Explore GitHub',
          copyable: false
        },
        {
          name: 'Location',
          value: 'Bengaluru, Karnataka, India',
          href: 'https://maps.google.com/?q=Bengaluru,+Karnataka,+India',
          icon: '📍',
          actionText: 'View on Maps',
          copyable: false
        }
      ]
    }
  ]
};
