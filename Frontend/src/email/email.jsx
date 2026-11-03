import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import './email.css';

function Email({ accountEmail, draftRecipient }) {
  const [emailData, setEmailData] = useState({
    sender: accountEmail || '',
    recipient: draftRecipient || '',
    subject: '',
    cc: '',
    message: '',
    file: ''
  });
  const [sentEmail, setSentEmail] = useState([]);
  const [sending, setSending] = useState(false);
  const [recipientSearch, setRecipientSearch] = useState('');
  const [senderSearch, setSenderSearch] = useState('');
  const [selectedEmail, setSelectedEmail] = useState(null);

  useEffect(() => {
    if (draftRecipient) setEmailData((prev) => ({ ...prev, recipient: draftRecipient }));
  }, [draftRecipient]);

  useEffect(() => {
    if (accountEmail) setEmailData((prev) => ({ ...prev, sender: accountEmail }));
  }, [accountEmail]);

  // Load the sent-email history for this user
  useEffect(() => {
    const loadEmails = async () => {
      const { data, error } = await supabase
        .from('emails')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) {
        console.error('Error loading emails:', error.message);
        return;
      }
      setSentEmail(data || []);
    };
    loadEmails();
  }, []);

  const handleOpenFile = async () => {
    try {
      const [fileHandle] = await window.showOpenFilePicker({
        types: [
          {
            description: 'Files',
            accept: { '*/*': ['.txt', '.pdf', '.png', '.jpg', '.docx'] }
          }
        ],
        excludeAcceptAllOption: true,
        multiple: false
      });

      const file = await fileHandle.getFile();
      setEmailData((prev) => ({ ...prev, file: file.name }));
    } catch (error) {
      if (error.name !== 'AbortError') console.error('Error opening file:', error);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setEmailData({ ...emailData, [name]: value });
  };

  const filteredEmails = sentEmail.filter((item) =>
    String(item.recipient || '').toLowerCase().includes(recipientSearch.trim().toLowerCase()) &&
    String(item.sender || '').toLowerCase().includes(senderSearch.trim().toLowerCase())
  );

  const handleSendEmail = async (e) => {
    e.preventDefault();
    setSending(true);

    try {
      // NOTE: this saves the email to your history. Actual delivery needs an email service
      // (e.g. a Supabase Edge Function that calls Resend or SendGrid).
      const { data, error } = await supabase
        .from('emails')
        .insert([
          {
            sender: emailData.sender,
            recipient: emailData.recipient,
            subject: emailData.subject,
            cc: emailData.cc,
            message: emailData.message,
            file: emailData.file,
            is_read: true
          }
        ])
        .select()
        .single();
      if (error) throw error;

      setSentEmail([data, ...sentEmail]);
      alert(`Email saved to your history for ${emailData.recipient}.`);

      setEmailData({
        sender: accountEmail || '',
        recipient: '',
        subject: '',
        cc: '',
        message: '',
        file: ''
      });
    } catch (error) {
      console.error('Error saving email:', error);
      alert('Failed to save email: ' + error.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="email-container">
      <div className="email-frame">
        <h3>Draft Email Message</h3>

        <form onSubmit={handleSendEmail}>
          <div className="form-group">
            <label>Sender: </label>
            <input type="email" name="sender" value={emailData.sender} onChange={handleInputChange} placeholder="Sender@gmail.com" required />
          </div>

          <div className="form-group">
            <label>Receiver: </label>
            <input type="email" name="recipient" value={emailData.recipient} onChange={handleInputChange} placeholder="Receiver@gmail.com" required />
          </div>

          <div className="form-group">
            <label>Subject:</label>
            <input type="text" name="subject" value={emailData.subject} onChange={handleInputChange} placeholder="Enter Subject" required />
          </div>

          <div className="form-group">
            <label>CC:</label>
            <input type="text" name="cc" value={emailData.cc} onChange={handleInputChange} placeholder="Enter CC" />
          </div>

          <div className="form-group">
            <label>Message</label>
            <textarea rows="6" name="message" value={emailData.message} onChange={handleInputChange} placeholder="Type your message here" required />
            <button type="button" onClick={handleOpenFile}>📎</button>
          </div>

          {emailData.file && (
            <div className="form-group">
              <div className="attachment-chip">
                <span className="file-badge">📎 FILE</span>
                <span className="file-name">{emailData.file}</span>
                <button type="button" className="remove-file-btn" onClick={() => setEmailData({ ...emailData, file: '' })}>
                  ❌
                </button>
              </div>
            </div>
          )}

          <div className="form-group">
            <button type="submit" className="primary-btn" disabled={sending}>
              {sending ? 'Sending...' : 'Send Email'}
            </button>
          </div>
        </form>

        <div className="email-history-section" style={{ marginTop: '30px' }}>
          <h4>Sent Emails History Log</h4>
          <div className="email-search-fields">
            <input
              type="search"
              aria-label="Search by receiver email"
              placeholder="Search receiver email..."
              value={recipientSearch}
              onChange={(e) => setRecipientSearch(e.target.value)}
            />
            <input
              type="search"
              aria-label="Search by sender email"
              placeholder="Search sender email..."
              value={senderSearch}
              onChange={(e) => setSenderSearch(e.target.value)}
            />
          </div>
          <div className="table-container scrollable-table-container" style={{ maxHeight: '250px', overflowY: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Recipient</th>
                  <th>Subject</th>
                  <th>CC</th>
                  <th>Attachment</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmails.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="empty-table">
                      {sentEmail.length === 0 ? 'No emails sent yet.' : 'No emails match your search.'}
                    </td>
                  </tr>
                ) : (
                  filteredEmails.map((item, index) => (
                    <tr key={item.id || index}>
                      <td>{item.recipient}</td>
                      <td>
                        <button type="button" className="email-log-open-btn" onClick={() => setSelectedEmail(item)}>
                          {item.subject || '(No subject)'}
                        </button>
                      </td>
                      <td>{item.cc || '-'}</td>
                      <td>{item.file ? `📎 ${item.file}` : 'None'}</td>
                      <td>{item.created_at ? new Date(item.created_at).toLocaleString() : 'Just now'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {selectedEmail && (
          <div className="email-preview-overlay" onClick={() => setSelectedEmail(null)}>
            <section
              className="email-preview"
              role="dialog"
              aria-modal="true"
              aria-labelledby="email-preview-subject"
              onClick={(e) => e.stopPropagation()}
            >
              <button type="button" className="email-preview-close" onClick={() => setSelectedEmail(null)} aria-label="Close email">
                ×
              </button>
              <h4 id="email-preview-subject">{selectedEmail.subject || '(No subject)'}</h4>
              <p><strong>From:</strong> {selectedEmail.sender || '-'}</p>
              <p><strong>To:</strong> {selectedEmail.recipient || '-'}</p>
              <p><strong>CC:</strong> {selectedEmail.cc || '-'}</p>
              <p><strong>Attachment:</strong> {selectedEmail.file || 'None'}</p>
              <p><strong>Saved:</strong> {selectedEmail.created_at ? new Date(selectedEmail.created_at).toLocaleString() : 'Just now'}</p>
              <div className="email-preview-message">{selectedEmail.message || '(No message content)'}</div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

export default Email;
