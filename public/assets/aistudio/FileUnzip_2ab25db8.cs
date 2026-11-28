using System.ComponentModel;
using System.Drawing;
using System.Windows.Forms;
using CCWin;

namespace STM8Burn;

public class FileUnzip : CCSkinMain
{
	private IContainer components = null;

	private ProgressBar progressBar1;

	private TextBox textBox1;

	public FileUnzip()
	{
		InitializeComponent();
	}

	public void InfoShow(string info, int prog)
	{
		((TextBoxBase)textBox1).AppendText(info);
		progressBar1.Value = prog;
	}

	protected override void Dispose(bool disposing)
	{
		if (disposing && components != null)
		{
			components.Dispose();
		}
		((CCSkinMain)this).Dispose(disposing);
	}

	private void InitializeComponent()
	{
		//IL_0002: Unknown result type (might be due to invalid IL or missing references)
		//IL_000c: Expected Obj, but got Unknown
		//IL_000d: Unknown result type (might be due to invalid IL or missing references)
		//IL_0017: Expected Obj, but got Unknown
		progressBar1 = new ProgressBar();
		textBox1 = new TextBox();
		((Control)this).SuspendLayout();
		((Control)progressBar1).Dock = (DockStyle)5;
		((Control)progressBar1).Location = new Point(4, 28);
		((Control)progressBar1).Name = "progressBar1";
		((Control)progressBar1).Size = new Size(894, 67);
		((Control)progressBar1).TabIndex = 4;
		((Control)textBox1).Location = new Point(7, 31);
		((TextBoxBase)textBox1).Multiline = true;
		((Control)textBox1).Name = "textBox1";
		((Control)textBox1).Size = new Size(888, 61);
		((Control)textBox1).TabIndex = 5;
		((ContainerControl)this).AutoScaleDimensions = new SizeF(6f, 12f);
		((ContainerControl)this).AutoScaleMode = (AutoScaleMode)1;
		((Form)this).ClientSize = new Size(902, 99);
		((Control)this).Controls.Add((Control)(object)textBox1);
		((Control)this).Controls.Add((Control)(object)progressBar1);
		((CCSkinMain)this).FormBorderStyle = (FormBorderStyle)3;
		((Form)this).MaximizeBox = false;
		((Form)this).MinimizeBox = false;
		((Control)this).Name = "FileUnzip";
		((Form)this).ShowIcon = false;
		((Form)this).StartPosition = (FormStartPosition)1;
		((Control)this).Text = "程序更新菜单(Program Update...)";
		((Control)this).ResumeLayout(false);
		((Control)this).PerformLayout();
	}
}
